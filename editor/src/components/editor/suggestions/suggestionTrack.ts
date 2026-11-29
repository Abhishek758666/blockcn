import { Fragment, Slice, type Mark, type Node as PMNode } from "@tiptap/pm/model";
import { Selection, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { ReplaceAroundStep, ReplaceStep } from "@tiptap/pm/transform";
import { DELETE_MARK, INSERT_MARK, suggestionBlocks } from "./suggestionModel";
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
  /**
   * Deleted content that spanned blocks, put back with its structure so a
   * reject restores the paragraphs (and any image or rule) as they were.
   */
  deletedSlice?: Slice;
  /**
   * Where the put-back content ends. Past `at` when the step left only block
   * boundaries (a code block cannot join a paragraph), which the deleted
   * content replaces, since it carries those boundaries itself.
   */
  deletedTo?: number;
  /** Ranges of new content to mark as this author's insertion. */
  inserted: Array<[number, number]>;
  /** The caret was before the deleted text (forward Delete), so it goes after the ghost. */
  forward: boolean;
  author: SuggestionAuthor;
  id: string;
  createdAt: number;
}

interface BlockInsert {
  kind: "blockInsert";
  pos: number;
  suggestion: BlockSuggestion;
  /** A second half's `split` tag: where the first half (tagged `head`) starts. */
  headPos?: number;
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

/** Maps a position in the step's output to the final document. */
type MapPoint = (pos: number, bias: number) => number;

/** True when the fragment holds text or a leaf node (an image, a rule), not only empty blocks. */
function hasContent(fragment: Fragment): boolean {
  let found = false;
  fragment.descendants((node) => {
    if (found) return false;
    if (node.isText || node.isLeaf) found = true;
    return !found;
  });
  return found;
}

/** The fragment without this author's own insertions: deleting your own suggestion really deletes it. */
function withoutOwnInserts(fragment: Fragment, authorId: string): Fragment {
  const kept: PMNode[] = [];
  fragment.forEach((node) => {
    if (node.isText && ownInsert(node.marks, authorId)) return;
    const block = decodeBlockSuggestion(node.attrs.suggestion);
    if (block?.kind === "insert" && block.authorId === authorId) return;
    kept.push(node.isLeaf ? node : node.copy(withoutOwnInserts(node.content, authorId)));
  });
  return Fragment.fromArray(kept);
}

/** A local edit this add-on should react to (not its own, not housekeeping, not a collaborator's). */
export function isTrackedEdit(transaction: Transaction): boolean {
  return transaction.docChanged && !skip(transaction);
}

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

/** First-half tags whose second half is gone (the halves were joined again): nothing is pending. */
function orphanSplitHeads(transactions: readonly Transaction[], doc: PMNode): number[] {
  if (!transactions.some((transaction) => !skip(transaction) && transaction.docChanged)) return [];
  const blocks = suggestionBlocks(doc);
  const tails = new Set(blocks.filter((block) => block.suggestion.kind === "split" && !block.suggestion.head).map((block) => block.id));
  return blocks.filter((block) => block.suggestion.kind === "split" && block.suggestion.head && !tails.has(block.id)).map((block) => block.pos);
}

function storedAttrs(attrs: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...attrs };
  delete copy.suggestion;
  delete copy.blockId;
  return copy;
}

/**
 * A replace that is neither one textblock nor a run of whole top-level blocks:
 * a deletion across paragraphs, or a paste of several paragraphs into one.
 *
 * The new content sits at `[from, from + slice.size]` of the step's output.
 * Text in the slice's open first and last children joins existing paragraphs,
 * so it is marked inline. Closed blocks in between are block insertions. All
 * of it shares one id, so it is accepted or rejected together.
 */
function trackStructural(
  before: PMNode,
  step: ReplaceStep,
  at: number,
  map: MapPoint,
  author: SuggestionAuthor,
  forward: boolean,
): Change[] {
  const createdAt = Date.now();
  const id = newSuggestionId();
  const changes: Change[] = [];
  const inserted: Array<[number, number]> = [];
  const { content, openStart, openEnd } = step.slice;
  const regionEnd = step.from + step.slice.size;
  // Content pasted inside one text block splits it in two. Both halves get a hidden
  // `split` tag with this id (the first one marked `head`), so rejecting the paste
  // joins exactly these halves, wherever they are and whatever moved between them.
  const $from = before.resolve(step.from);
  // Enter (two empty open paragraphs) splits too, but brings nothing; it stays untracked.
  const splitsTextblock =
    openStart > 0 &&
    openEnd > 0 &&
    content.childCount >= 2 &&
    (content.childCount > 2 || hasContent(content)) &&
    $from.parent.isTextblock &&
    $from.sameParent(before.resolve(step.to));
  content.forEach((child, offset, index) => {
    const start = step.from - openStart + offset;
    const open = (index === 0 && openStart > 0) || (index === content.childCount - 1 && openEnd > 0);
    if (splitsTextblock && index === content.childCount - 1) {
      const headPos = map($from.before(), -1);
      changes.push({ kind: "blockInsert", pos: headPos, suggestion: { ...identity(author, createdAt), id, kind: "split", head: true } });
      changes.push({ kind: "blockInsert", pos: map(start, 1), headPos, suggestion: { ...identity(author, createdAt), id, kind: "split" } });
    }
    if (open || child.isInline) {
      const from = Math.max(start, step.from);
      const to = Math.min(start + child.nodeSize, regionEnd);
      if (to > from) inserted.push([map(from, 1), map(to, -1)]);
      return;
    }
    // StarterKit's trailing paragraph is housekeeping, not a suggestion.
    if (child.type.name !== "paragraph" || child.textContent.length > 0) {
      changes.push({
        kind: "blockInsert",
        pos: map(start, 1),
        suggestion: { ...identity(author, createdAt), id, kind: "insert" },
      });
    }
  });

  const removed = before.slice(step.from, step.to);
  const kept = new Slice(withoutOwnInserts(removed.content, author.id), removed.openStart, removed.openEnd);
  // A join with nothing to show (Backspace at the start of a paragraph) stays a plain join.
  const deletedSlice = hasContent(kept.content) ? kept : undefined;
  const deletedTo = hasContent(content) ? at : map(regionEnd, -1);
  if (deletedSlice || inserted.length) {
    changes.push({ kind: "inline", at, deleted: [], deletedSlice, deletedTo, inserted, forward, author, id, createdAt });
  }
  return changes;
}

function collectReplace(
  before: PMNode,
  step: ReplaceStep,
  map: MapPoint,
  author: SuggestionAuthor,
  finalDoc: PMNode,
  forward: boolean,
): Change[] {
  const at = map(step.from, 1);
  const markEnd = map(step.from + step.slice.size, -1);
  if (isInline(before, step)) {
    const kept = inlineNodes(before, step.from, step.to).filter((node) => !ownInsert(node.marks, author.id));
    let createdAt = Date.now();
    let id = newSuggestionId();
    const continued = kept.length === 0 && step.slice.size > 0
      ? adjacentMark(finalDoc, at, "before", INSERT_MARK, author.id)
      : step.slice.size === 0 && kept.length > 0
        // Backspace grows the ghost after the caret; forward Delete, the one before it.
        ? adjacentMark(finalDoc, at, forward ? "before" : "after", DELETE_MARK, author.id)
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
    const inserted: Array<[number, number]> = markEnd > at ? [[at, markEnd]] : [];
    return [{ kind: "inline", at, deleted, inserted, forward, author, id, createdAt }];
  }

  const removed = wholeTopBlocks(before, step.from, step.to);
  const inserted: PMNode[] = [];
  if (step.slice.openStart === 0 && step.slice.openEnd === 0) step.slice.content.forEach((node) => inserted.push(node));
  const topLevel = before.resolve(step.from).depth === 0;
  if (!topLevel || !removed) return trackStructural(before, step, at, map, author, forward);

  if (inserted.length === 0 && removed.length > 0) {
    const nodes = removed.flatMap((node) => {
      const existing = decodeBlockSuggestion(node.attrs.suggestion);
      if (existing?.kind === "insert" && existing.authorId === author.id) return [];
      // A split `head` tag is only a marker, so that block is deleted like any other.
      if (existing && !(existing.kind === "split" && existing.head)) return [node];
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

function collect(
  transactions: readonly Transaction[],
  finalDoc: PMNode,
  author: SuggestionAuthor,
  previous: Selection,
): Change[] {
  const changes: Change[] = [];
  transactions.forEach((transaction, index) => {
    if (skip(transaction) || !transaction.docChanged) return;
    transaction.steps.forEach((step, stepIndex) => {
      const before = transaction.docs[stepIndex] ?? transaction.before;
      if (step instanceof ReplaceStep) {
        const map: MapPoint = (pos, bias) => mapPoint(transactions, index, stepIndex + 1, pos, bias);
        // Forward Delete: a pure deletion that starts where the caret was.
        const forward = index === 0 && stepIndex === 0 && previous.empty && previous.from === step.from
          && step.slice.size === 0 && step.to > step.from;
        changes.push(...collectReplace(before, step, map, author, finalDoc, forward));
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
export function trackSuggestions(
  transactions: readonly Transaction[],
  state: EditorState,
  author: SuggestionAuthor,
  /** The selection before these transactions, to tell forward Delete from Backspace. */
  previous: Selection,
): Transaction | null {
  if (transactions.every(skip)) return null;
  const schema = state.schema;
  const insertType = schema.marks[INSERT_MARK];
  const changes = collect(transactions, state.doc, author, previous);
  const stripped = orphanSplitHeads(transactions, state.doc).sort((a, b) => b - a);
  if (!changes.length && stripped.length === 0) return null;
  if (changes.length && !insertType) return null;
  const tr = state.tr;
  tr.setMeta(SUGGESTION_META, true);
  const ordered = [...changes].sort((a, b) => {
    const pos = (change: Change) => (change.kind === "inline" || change.kind === "blockDelete" ? change.at : change.pos);
    // At the same position, re-inserting deleted content goes last, so it does
    // not shift a block another change still has to mark.
    return pos(b) - pos(a) || Number(a.kind === "inline") - Number(b.kind === "inline");
  });
  for (const change of ordered) {
    if (change.kind === "inline") {
      const attrs = {
        id: change.id,
        authorId: change.author.id,
        authorName: change.author.name,
        createdAt: change.createdAt,
        color: suggestionColor(change.author),
      };
      const deleteType = schema.marks[DELETE_MARK];
      for (const [from, to] of change.inserted) {
        if (to <= from) continue;
        // Typing inside someone else's deletion inherits their mark. The new
        // text is this author's insertion, so accepting the deletion must keep it.
        if (deleteType) tr.removeMark(from, to, deleteType);
        tr.addMark(from, to, insertType.create(attrs));
      }
      const at = change.at;
      const keepCaret = tr.selection.empty && tr.selection.from === at;
      if (change.deleted.length) {
        const ghost = Fragment.from(change.deleted);
        tr.insert(at, ghost);
        if (keepCaret) tr.setSelection(TextSelection.create(tr.doc, change.forward ? at + ghost.size : at));
      } else if (change.deletedSlice && deleteType) {
        const first = tr.steps.length;
        const to = Math.max(at, change.deletedTo ?? at);
        tr.replace(at, to, change.deletedSlice);
        const placed = tr.mapping.slice(first);
        const start = placed.map(at, -1);
        const end = placed.map(to, 1);
        tr.addMark(start, end, deleteType.create(attrs));
        // An image or a rule has no text to mark, so it carries the deletion itself.
        const leaves: number[] = [];
        tr.doc.nodesBetween(start, end, (node, pos) => {
          if (node.isBlock && node.isLeaf && pos >= start && pos + node.nodeSize <= end && "suggestion" in node.attrs) leaves.push(pos);
        });
        for (const pos of leaves) {
          tr.setNodeAttribute(pos, "suggestion", encodeBlockSuggestion({ ...identity(change.author, change.createdAt), id: change.id, kind: "delete" }));
        }
        if (keepCaret) tr.setSelection(Selection.near(tr.doc.resolve(change.forward ? end : start), change.forward ? 1 : -1));
      }
      continue;
    }
    if (change.kind === "blockDelete") {
      tr.insert(change.at, Fragment.from(change.nodes));
      continue;
    }
    const node = tr.doc.nodeAt(change.pos);
    if (!node) continue;
    // A split tag never replaces another suggestion on that block; without it, reject keeps the split.
    if (change.suggestion.kind === "split" && (!node.isTextblock || node.attrs.suggestion)) continue;
    let suggestion = change.suggestion;
    // Changes run from the end, so the first half (earlier in the doc) is tagged after this one.
    // Pair only when it can carry the tag; otherwise reject joins with whatever text block precedes.
    if (change.kind === "blockInsert" && suggestion.kind === "split" && !suggestion.head && change.headPos != null) {
      const head = tr.doc.nodeAt(change.headPos);
      if (head?.isTextblock && !head.attrs.suggestion) suggestion = { ...suggestion, paired: true };
    }
    tr.setNodeAttribute(change.pos, "suggestion", encodeBlockSuggestion(suggestion));
  }
  for (const original of stripped) {
    const pos = tr.mapping.map(original);
    if (tr.doc.nodeAt(pos)?.attrs.suggestion) tr.setNodeAttribute(pos, "suggestion", null);
  }
  return tr.steps.length ? tr : null;
}
