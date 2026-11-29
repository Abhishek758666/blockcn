import { Fragment, Mark, type Node as PMNode } from "@tiptap/pm/model";
import { isAnnotationMark, keptOnReplace } from "../schema/codeBlock";

/**
 * Marks for text that replaces `from..to`: the formatting where the match starts,
 * plus any annotation that opts in (`keptOnReplace`) and covers the whole match.
 * Other annotations (a pending deletion) are dropped, or accepting them would
 * remove the new text.
 */
export function replacementMarks(doc: PMNode, from: number, to: number): readonly Mark[] {
  const start = doc.nodeAt(from)?.marks ?? [];
  return start.filter((mark) => {
    if (!isAnnotationMark(mark)) return true;
    if (!keptOnReplace(mark)) return false;
    let covered = true;
    doc.nodesBetween(from, to, (node) => {
      if (node.isText && !mark.isInSet(node.marks)) covered = false;
      return covered;
    });
    return covered;
  });
}

/** Stop after this many hits so a broad query cannot mark a whole large document. */
export const FIND_MATCH_CAP = 1000;

export interface FindQuery {
  query: string;
  replacement: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  regex: boolean;
}

export interface FindHit {
  from: number;
  to: number;
  /** The text that was matched, so a later replace can see that it changed. */
  text: string;
  /** Text that replaces this hit. Equals `replacement`, or the regex substitution. */
  next: string;
}

export interface FindScan {
  matches: FindHit[];
  error: "invalid" | null;
  capped: boolean;
}

const EMPTY: FindScan = { matches: [], error: null, capped: false };

function escapeRegExp(value: string): string {
  return value.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
}

function substitute(match: RegExpExecArray, replacement: string): string {
  return replacement.replace(/\$(\$|&|\d+)/g, (full, token: string) => {
    if (token === "$") return "$";
    if (token === "&") return match[0];
    return match[Number(token)] ?? full;
  });
}

function compile(query: FindQuery): { re: RegExp | null; error: "invalid" | null } {
  const source = query.regex ? query.query : escapeRegExp(query.query);
  if (query.regex) {
    try {
      RegExp(source, "u");
    } catch {
      return { re: null, error: "invalid" };
    }
  }
  const wrapped = query.wholeWord ? `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])` : source;
  const flags = query.caseSensitive ? "gu" : "giu";
  try {
    return { re: new RegExp(wrapped, flags), error: null };
  } catch {
    return { re: null, error: "invalid" };
  }
}

function scanTextblock(node: PMNode, pos: number, re: RegExp, query: FindQuery, matches: FindHit[], cap: number): boolean {
  const runs: { text: string; positions: number[] }[] = [];
  let run: { text: string; positions: number[] } | null = null;
  const flush = () => {
    if (run?.text) runs.push(run);
    run = null;
  };
  node.descendants((child, offset) => {
    if (child.isText && child.text) {
      run ??= { text: "", positions: [] };
      const start = pos + 1 + offset;
      run.text += child.text;
      for (let index = 0; index < child.text.length; index += 1) run.positions.push(start + index);
      return false;
    }
    // A hard break or an inline atom ends the run, so a match cannot delete it.
    if (child.isLeaf) {
      flush();
      return false;
    }
    return true;
  });
  flush();
  for (const piece of runs) {
    re.lastIndex = 0;
    let found = re.exec(piece.text);
    while (found) {
      if (found[0].length === 0) {
        re.lastIndex += 1;
      } else {
        const from = piece.positions[found.index];
        const last = piece.positions[found.index + found[0].length - 1];
        if (from !== undefined && last !== undefined) {
          matches.push({
            from,
            to: last + 1,
            text: found[0],
            next: query.regex ? substitute(found, query.replacement) : query.replacement,
          });
          if (matches.length >= cap) return true;
        }
      }
      found = re.exec(piece.text);
    }
  }
  return false;
}

/** Hits inside one textblock. `pos` is the position before that block. */
export function searchTextblock(node: PMNode, pos: number, query: FindQuery): FindHit[] {
  if (!query.query || !node.isTextblock) return [];
  const compiled = compile(query);
  if (!compiled.re) return [];
  const matches: FindHit[] = [];
  scanTextblock(node, pos, compiled.re, query, matches, Number.POSITIVE_INFINITY);
  return matches;
}

/**
 * Matches inside each textblock, so a hit can cross bold and plain text but
 * not a block boundary. Code, callouts, table cells, columns, and collapsed
 * toggles are included because their text is still in the document.
 */
export function searchDocument(doc: PMNode, query: FindQuery, cap = FIND_MATCH_CAP): FindScan {
  if (!query.query) return EMPTY;
  const compiled = compile(query);
  if (!compiled.re) return { matches: [], error: compiled.error, capped: false };
  const re = compiled.re;
  const matches: FindHit[] = [];
  let capped = false;

  doc.descendants((node, pos) => {
    if (capped) return false;
    if (!node.isTextblock) return true;
    capped = scanTextblock(node, pos, re, query, matches, cap);
    return false;
  });

  return { matches, error: null, capped };
}

function pushText(out: PMNode[], schema: PMNode["type"]["schema"], text: string, marks: readonly Mark[]) {
  if (!text) return;
  const last = out[out.length - 1];
  if (last?.isText && Mark.sameSet(last.marks, marks)) {
    out[out.length - 1] = schema.text(`${last.text ?? ""}${text}`, marks);
    return;
  }
  out.push(schema.text(text, marks));
}

/**
 * One copy of `doc` with every hit already substituted, so Replace All is a
 * single step instead of one step per hit.
 */
export function documentWithHits(doc: PMNode, hits: readonly FindHit[]): PMNode {
  const sorted = [...hits].sort((a, b) => a.from - b.from);
  let index = 0;

  const fillTextblock = (node: PMNode, pos: number): Fragment => {
    const schema = node.type.schema;
    const out: PMNode[] = [];
    node.forEach((child, offset) => {
      const childPos = pos + 1 + offset;
      if (!child.isText || !child.text) {
        out.push(child);
        return;
      }
      const text = child.text;
      const textEnd = childPos + text.length;
      let local = 0;
      while (index < sorted.length && sorted[index]!.from < textEnd) {
        const hit = sorted[index]!;
        if (hit.to <= childPos) {
          index += 1;
          continue;
        }
        const start = Math.max(hit.from, childPos);
        const end = Math.min(hit.to, textEnd);
        if (start - childPos > local) pushText(out, schema, text.slice(local, start - childPos), child.marks);
        // The replacement keeps formatting but not annotations (tracked changes), as Replace All's per-match path does.
        if (hit.from >= childPos && hit.from < textEnd) {
          pushText(out, schema, hit.next, replacementMarks(doc, hit.from, hit.to));
        }
        local = end - childPos;
        if (hit.to <= textEnd) index += 1;
        else break;
      }
      if (local < text.length) pushText(out, schema, text.slice(local), child.marks);
    });
    return Fragment.fromArray(out);
  };

  const rebuild = (node: PMNode, pos: number): PMNode => {
    if (node.isLeaf) return node;
    if (node.isTextblock) return node.copy(fillTextblock(node, pos));
    const children: PMNode[] = [];
    node.forEach((child, offset) => {
      children.push(rebuild(child, pos + 1 + offset));
    });
    return node.copy(Fragment.fromArray(children));
  };

  return rebuild(doc, -1);
}
