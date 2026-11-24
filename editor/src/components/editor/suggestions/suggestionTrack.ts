import { Fragment, type Mark, type Node as PMNode } from "@tiptap/pm/model";
import { TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { ReplaceAroundStep, ReplaceStep } from "@tiptap/pm/transform";
import { DELETE_MARK, INSERT_MARK } from "./suggestionModel";
import {
  decodeBlockSuggestion,
  encodeBlockSuggestion,
  newSuggestionId,
  suggestionColor,
  SUGGESTION_META,
  type BlockSuggestion,
  type SuggestionAuthor,
} from "./suggestionTypes";

interface InlineChange {
  kind: "inline";
  at: number;
  deleted: PMNode[];
  markFrom: number;
  markTo: number;
  author: SuggestionAuthor;
  id: string;
  createdAt: number;
}

interface BlockInsert {
  kind: "blockInsert";
  pos: number;
  suggestion: BlockSuggestion;
}

interface BlockDelete {
  kind: "blockDelete";
  at: number;
  nodes: PMNode[];
}

interface BlockTurn {
  kind: "blockTurn";
  pos: number;
  suggestion: BlockSuggestion;
}

type Change = InlineChange | BlockInsert | BlockDelete | BlockTurn;

function skip(transaction: Transaction): boolean {
  if (transaction.getMeta(SUGGESTION_META)) return true;
  if (transaction.getMeta("blockcnNotAnEdit")) return true;
  if (transaction.getMeta("addToHistory") === false) return true;
  const remote = transaction.getMeta("y-sync$") as { isChangeOrigin?: boolean } | undefined;
  if (remote?.isChangeOrigin) return true;
  const history = transaction.getMeta("history$") as { historyState?: unknown } | undefined;
  return Boolean(history && "historyState" in history);
}

function mapPoint(transactions: readonly Transaction[], index: number, afterStep: number, pos: number, bias: number): number {
  let point = pos;
  const transaction = transactions[index]!;
  for (let step = afterStep; step < transaction.mapping.maps.length; step += 1) {
    point = transaction.mapping.maps[step]!.map(point, bias);
  }
  for (let later = index + 1; later < transactions.length; later += 1) {
    point = transactions[later]!.mapping.map(point, bias);
  }
  return point;
}

function wholeTopBlocks(doc: PMNode, from: number, to: number): PMNode[] | null {
  if (from === to) return [];
  const $from = doc.resolve(from);
  const $to = doc.resolve(to);
  if ($from.depth !== 0 || $to.depth !== 0) return null;
  const nodes: PMNode[] = [];
  doc.forEach((node, offset) => {
    if (offset >= from && offset + node.nodeSize <= to) nodes.push(node);
  });
  const size = nodes.reduce((sum, node) => sum + node.nodeSize, 0);
  if (!nodes.length || size !== to - from) return null;
  return nodes;
}

/** Text and inline atoms fully inside the range. A hard break is an atom, not text. */
function inlineNodes(doc: PMNode, from: number, to: number): PMNode[] {
  const out: PMNode[] = [];
  if (from >= to) return out;
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.isText && node.text) {
      const start = Math.max(from, pos);
      const end = Math.min(to, pos + node.nodeSize);
      const text = node.text.slice(start - pos, end - pos);
      if (text) out.push(doc.type.schema.text(text, node.marks));
      return false;
    }
    if (node.isInline && node.isLeaf && pos >= from && pos + node.nodeSize <= to) {
      out.push(node);
      return false;
    }
    return true;
  });
  return out;
}

function withMark(node: PMNode, mark: Mark): PMNode {
  // Leaf nodes report an empty mark set; the parent textblock is what allows
  // the mark. `mark()` still stores it, which is how text marks work.
  return node.mark(mark.addToSet(node.marks));
}

/**
 * Blocks the slice inserts as a whole. The first child is skipped when the
 * slice is open at the start (a split's wrapper), and the last when it is
 * open at the end (the paragraph the paste joins into).
 */
function closedInsertedBlocks(step: ReplaceStep): PMNode[] {
  const content = step.slice.content;
  const count = content.childCount;
  if (!count) return [];
  const start = step.slice.openStart > 0 ? 1 : 0;
  const end = step.slice.openEnd > 0 ? count - 1 : count;
  const nodes: PMNode[] = [];
  for (let index = start; index < end; index += 1) {
    const node = content.child(index);
    if (node?.isBlock) nodes.push(node);
  }
  return nodes;
}

function isInline(before: PMNode, step: ReplaceStep): boolean {
  if (step.slice.openStart > 0 || step.slice.openEnd > 0) return false;
  let inline = true;
  step.slice.content.forEach((node) => {
    if (!node.isInline) inline = false;
  });
  if (!inline) return false;
  const $from = before.resolve(step.from);
  const $to = before.resolve(step.to);
  return $from.sameParent($to) && $from.parent.isTextblock;
}

function ownInsert(marks: readonly Mark[], authorId: string): boolean {
  return marks.some((mark) => mark.type.name === INSERT_MARK && mark.attrs.authorId === authorId);
}

function adjacentMark(doc: PMNode, pos: number, side: "before" | "after", typeName: string, authorId: string): Mark | null {
  if (pos < 0 || pos > doc.content.size) return null;
  const $pos = doc.resolve(pos);
  const node = side === "before" ? $pos.nodeBefore : $pos.nodeAfter;
  if (!node) return null;
  return node.marks.find((mark) => mark.type.name === typeName && mark.attrs.authorId === authorId) ?? null;
}

function identity(author: SuggestionAuthor, createdAt: number): BlockSuggestion {
  return {
    id: newSuggestionId(),
    kind: "insert",
    authorId: author.id,
    authorName: author.name,
    createdAt,
    color: suggestionColor(author),
  };
}

function storedAttrs(attrs: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...attrs };
  delete copy.suggestion;
  delete copy.blockId;
  return copy;
}

/** A replace that is neither one textblock nor a run of whole top-level blocks. */
function trackStructural(
  before: PMNode,
  step: ReplaceStep,
  at: number,
  markEnd: number,
  author: SuggestionAuthor,
): Change[] {
  const blocks = closedInsertedBlocks(step);
  const kept = inlineNodes(before, step.from, step.to).filter((node) => !ownInsert(node.marks, author.id));
  const changes: Change[] = [];
  if (kept.length) {
    const createdAt = Date.now();
    const id = newSuggestionId();
    const deleteMark = before.type.schema.marks[DELETE_MARK]?.create({
      id,
      authorId: author.id,
      authorName: author.name,
      createdAt,
      color: suggestionColor(author),
    });
    if (deleteMark) {
      changes.push({
        kind: "inline",
        at,
        deleted: kept.map((node) => withMark(node, deleteMark)),
        // Block inserts carry the new paragraphs. Don't also mark their text.
        markFrom: at,
        markTo: blocks.length ? at : markEnd,
        author,
        id,
        createdAt,
      });
    }
  }
  let pos = at;
  for (const node of blocks) {
    if (node.type.name !== "paragraph" || node.textContent.length > 0) {
      changes.push({ kind: "blockInsert", pos, suggestion: { ...identity(author, Date.now()), kind: "insert" } });
    }
    pos += node.nodeSize;
  }
  return changes;
}

function collectReplace(
  before: PMNode,
  step: ReplaceStep,
  at: number,
  markEnd: number,
  author: SuggestionAuthor,
  finalDoc: PMNode,
): Change[] {
  if (isInline(before, step)) {
    const kept = inlineNodes(before, step.from, step.to).filter((node) => !ownInsert(node.marks, author.id));
    let createdAt = Date.now();
    let id = newSuggestionId();
    const continued = kept.length === 0 && step.slice.size > 0
      ? adjacentMark(finalDoc, at, "before", INSERT_MARK, author.id)
      : step.slice.size === 0 && kept.length > 0
        ? adjacentMark(finalDoc, at, "after", DELETE_MARK, author.id)
        : null;
    if (continued && typeof continued.attrs.id === "string") {
      id = continued.attrs.id;
      if (typeof continued.attrs.createdAt === "number") createdAt = continued.attrs.createdAt;
    }
    const deleteMark = before.type.schema.marks[DELETE_MARK]?.create({
      id,
      authorId: author.id,
      authorName: author.name,
      createdAt,
      color: suggestionColor(author),
    });
    if (!deleteMark && kept.length > 0) return [];
    const deleted = deleteMark ? kept.map((node) => withMark(node, deleteMark)) : [];
    if (!deleted.length && markEnd === at) return [];
    return [{ kind: "inline", at, deleted, markFrom: at, markTo: markEnd, author, id, createdAt }];
  }

  const removed = wholeTopBlocks(before, step.from, step.to);
  const inserted: PMNode[] = [];
  if (step.slice.openStart === 0 && step.slice.openEnd === 0) step.slice.content.forEach((node) => inserted.push(node));
  const topLevel = before.resolve(step.from).depth === 0;
  if (!topLevel || !removed) return trackStructural(before, step, at, markEnd, author);

  if (inserted.length === 0 && removed.length > 0) {
    const nodes = removed.flatMap((node) => {
      const existing = decodeBlockSuggestion(node.attrs.suggestion);
      if (existing?.kind === "insert" && existing.authorId === author.id) return [];
      if (existing) return [node];
      return [node.type.create(
        { ...node.attrs, suggestion: encodeBlockSuggestion({ ...identity(author, Date.now()), kind: "delete" }) },
        node.content,
        node.marks,
      )];
    });
    if (!nodes.length) return [];
    return [{ kind: "blockDelete", at, nodes }];
  }

  const insertedBlocks = inserted.length > 0 && inserted.every((node) => node.isBlock);
  const onlyEmptyRemoved = removed.every((node) => node.textContent.length === 0);
  if (insertedBlocks && (removed.length === 0 || onlyEmptyRemoved)) {
    const marked: Change[] = [];
    let pos = at;
    for (const node of inserted) {
      // StarterKit's trailing paragraph is housekeeping, not a suggestion.
      if (node.type.name !== "paragraph" || node.textContent.length > 0) {
        marked.push({ kind: "blockInsert", pos, suggestion: { ...identity(author, Date.now()), kind: "insert" } });
      }
      pos += node.nodeSize;
    }
    return marked;
  }
  return [];
}

function collectTurn(before: PMNode, step: ReplaceAroundStep, pos: number, author: SuggestionAuthor): BlockTurn | null {
  const node = before.nodeAt(step.from);
  if (!node?.isBlock || step.from + node.nodeSize !== step.to) return null;
  if (step.gapFrom !== step.from + 1 || step.gapTo !== step.to - 1) return null;
  const shell = step.slice.content.firstChild;
  if (!shell || step.slice.content.childCount !== 1) return null;
  if (shell.type === node.type && JSON.stringify(storedAttrs(shell.attrs)) === JSON.stringify(storedAttrs(node.attrs))) return null;
  if (typeof node.attrs.suggestion === "string" && node.attrs.suggestion) return null;
  return {
    kind: "blockTurn",
    pos,
    suggestion: {
      ...identity(author, Date.now()),
      kind: "turn",
      fromType: node.type.name,
      fromAttrs: storedAttrs(node.attrs),
    },
  };
}

function collect(transactions: readonly Transaction[], finalDoc: PMNode, author: SuggestionAuthor): Change[] {
  const changes: Change[] = [];
  transactions.forEach((transaction, index) => {
    if (skip(transaction) || !transaction.docChanged) return;
    transaction.steps.forEach((step, stepIndex) => {
      const before = transaction.docs[stepIndex] ?? transaction.before;
      if (step instanceof ReplaceStep) {
        const at = mapPoint(transactions, index, stepIndex + 1, step.from, 1);
        const markEnd = mapPoint(transactions, index, stepIndex + 1, step.from + step.slice.size, -1);
        changes.push(...collectReplace(before, step, at, markEnd, author, finalDoc));
        return;
      }
      if (step instanceof ReplaceAroundStep) {
        const pos = mapPoint(transactions, index, stepIndex + 1, step.from, 1);
        const change = collectTurn(before, step, pos, author);
        if (change) changes.push(change);
      }
    });
  });
  return changes;
}

/** Rewrites a suggesting-mode transaction so deletions stay marked and insertions are marked. */
export function trackSuggestions(transactions: readonly Transaction[], state: EditorState, author: SuggestionAuthor): Transaction | null {
  if (transactions.every(skip)) return null;
  const schema = state.schema;
  const insertType = schema.marks[INSERT_MARK];
  const changes = collect(transactions, state.doc, author);
  if (!changes.length || !insertType) return null;
  const tr = state.tr;
  tr.setMeta(SUGGESTION_META, true);
  const ordered = [...changes].sort((a, b) => {
    const pos = (change: Change) => (change.kind === "inline" || change.kind === "blockDelete" ? change.at : change.pos);
    return pos(b) - pos(a);
  });
  for (const change of ordered) {
    if (change.kind === "inline") {
      if (change.markTo > change.markFrom) {
        const deleteType = schema.marks[DELETE_MARK];
        // Typing inside someone else's deletion inherits their mark. The new
        // text is this author's insertion, so accepting the deletion must keep it.
        if (deleteType) tr.removeMark(change.markFrom, change.markTo, deleteType);
        tr.addMark(change.markFrom, change.markTo, insertType.create({
          id: change.id,
          authorId: change.author.id,
          authorName: change.author.name,
          createdAt: change.createdAt,
          color: suggestionColor(change.author),
        }));
      }
      if (change.deleted.length) {
        const at = change.at;
        const keepCaret = tr.selection.empty && tr.selection.from === at;
        tr.insert(at, Fragment.from(change.deleted));
        if (keepCaret) tr.setSelection(TextSelection.create(tr.doc, at));
      }
      continue;
    }
    if (change.kind === "blockDelete") {
      tr.insert(change.at, Fragment.from(change.nodes));
      continue;
    }
    const node = tr.doc.nodeAt(change.pos);
    if (!node) continue;
    tr.setNodeAttribute(change.pos, "suggestion", encodeBlockSuggestion(change.suggestion));
  }
  return tr.steps.length ? tr : null;
}
