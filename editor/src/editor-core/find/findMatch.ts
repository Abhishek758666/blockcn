import type { Node as PMNode } from "@tiptap/pm/model";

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
            if (matches.length >= cap) {
              capped = true;
              break;
            }
          }
        }
        found = re.exec(piece.text);
      }
      if (capped) break;
    }
    return false;
  });

  return { matches, error: null, capped };
}
