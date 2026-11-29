import type { EditorState, Transaction } from "@tiptap/pm/state";
import { suggestionBlocks, suggestionMarkRanges } from "./suggestionModel";
import { decodeBlockSuggestion, SUGGESTION_META, type BlockSuggestion } from "./suggestionTypes";

interface Op {
  pos: number;
  apply: (tr: Transaction) => void;
}

function isSplitHead(value: unknown, id: string): boolean {
  const suggestion = decodeBlockSuggestion(value);
  return suggestion?.kind === "split" && suggestion.head === true && suggestion.id === id;
}

/** What this action removes: deletions on accept, insertions on reject. */
function removedKind(action: "accept" | "reject"): "insert" | "delete" {
  return action === "accept" ? "delete" : "insert";
}

/**
 * Removes the text and blocks this action drops for one id. Pieces separated
 * only by block boundaries are deleted as one range, so a suggestion that
 * spanned paragraphs joins them again, as the original edit did.
 */
function removalOps(state: EditorState, id: string, action: "accept" | "reject"): Op[] {
  const kind = removedKind(action);
  const blocks = suggestionBlocks(state.doc).filter((block) => block.id === id);
  type Piece = { from: number; to: number; split?: boolean; splitAt?: number; paired?: boolean };
  const pieces: Piece[] = [
    ...suggestionMarkRanges(state.doc)
      .filter((range) => range.id === id && range.kind === kind)
      .map((range) => ({ from: range.from, to: range.to })),
    ...blocks
      .filter((block) => block.suggestion.kind === kind)
      .map((block) => ({ from: block.pos, to: block.pos + block.size })),
    // A `split` tag is where a paste divided a text block: an empty piece at the
    // start of the second half, so rejecting joins the halves again.
    ...(action === "reject"
      ? blocks
          .filter((block) => block.suggestion.kind === "split" && !block.suggestion.head)
          .map((block) => ({
            from: block.pos,
            to: block.pos,
            split: true,
            splitAt: block.pos,
            paired: block.suggestion.paired,
          }))
      : []),
  ].sort((a, b) => a.from - b.from || a.to - b.to);
  const spans: Piece[] = [];
  for (const piece of pieces) {
    const last = spans[spans.length - 1];
    if (last && piece.from <= last.to) last.to = Math.max(last.to, piece.to);
    else if (last && state.doc.textBetween(last.to, piece.from, "", "\uFFFC") === "") last.to = piece.to;
    else spans.push({ from: piece.from, to: piece.to });
    if (piece.split) {
      const span = spans[spans.length - 1]!;
      span.split = true;
      span.splitAt = piece.splitAt;
      span.paired = piece.paired;
    }
  }
  // Only a span that reaches a `split` tag joins: it is widened into the text
  // block before it and into the tagged half, so the delete merges the two.
  // Without the tag (the half was deleted) no unrelated block is joined.
  for (const span of spans) {
    if (!span.split || span.splitAt == null) continue;
    const $split = state.doc.resolve(span.splitAt);
    const spanStart = state.doc.resolve(span.from);
    const joinSource =
      span.from < span.splitAt
        ? spanStart.parent.isTextblock ? spanStart.parent : spanStart.nodeBefore?.isTextblock ? spanStart.nodeBefore : null
        : $split.parent.isTextblock ? $split.parent : $split.nodeBefore?.isTextblock ? $split.nodeBefore : null;
    // A paired tag joins only with its own first half; if that half was deleted or moved, keep the split.
    if (span.paired && !isSplitHead(joinSource?.attrs.suggestion, id)) continue;
    const joinedFrom = $split.parent.isTextblock ? span.splitAt : $split.nodeBefore?.isTextblock ? span.splitAt - 1 : null;
    const joinedTo = $split.parent.isTextblock ? span.splitAt : $split.nodeAfter?.isTextblock ? span.splitAt + 1 : null;
    const mergedFrom = span.from < span.splitAt && spanStart.nodeBefore?.isTextblock ? span.from - 1 : null;
    if (mergedFrom !== null) span.from = mergedFrom;
    else if (joinedFrom !== null && span.from === span.splitAt) span.from = joinedFrom;
    if (joinedTo !== null) span.to = Math.max(span.to, joinedTo);
  }
  return spans.map((span) => ({
    pos: span.from,
    apply: (tr: Transaction) => {
      const from = tr.mapping.map(span.from, 1);
      const to = tr.mapping.map(span.to, -1);
      if (to > from) tr.delete(from, to);
    },
  }));
}

/** Clears the marks this action keeps: insertions on accept, deletions on reject. */
function markOps(state: EditorState, id: string, action: "accept" | "reject"): Op[] {
  const kind = removedKind(action);
  return suggestionMarkRanges(state.doc)
    .filter((range) => range.id === id && range.kind !== kind)
    .map((range) => ({
      pos: range.from,
      apply: (tr: Transaction) => {
        const from = tr.mapping.map(range.from, 1);
        const to = tr.mapping.map(range.to, -1);
        const type = state.schema.marks[range.kind === "insert" ? "suggestionInsert" : "suggestionDelete"];
        if (to > from && type) tr.removeMark(from, to, type);
      },
    }));
}

function blockOps(state: EditorState, id: string, action: "accept" | "reject"): Op[] {
  const kind = removedKind(action);
  return suggestionBlocks(state.doc)
    .filter((block) => block.id === id && block.suggestion.kind !== kind)
    .map((block) => ({
      pos: block.pos,
      apply: (tr: Transaction) => {
        const suggestion = block.suggestion;
        const pos = tr.mapping.map(block.pos, 1);
        if (action === "reject" && suggestion.kind === "turn") {
          restoreTurn(tr, pos, suggestion);
          return;
        }
        tr.setNodeAttribute(pos, "suggestion", null);
      },
    }));
}

function restoreTurn(tr: Transaction, pos: number, suggestion: BlockSuggestion) {
  const node = tr.doc.nodeAt(pos);
  const type = node?.type.schema.nodes[suggestion.fromType ?? ""];
  if (!node || !type) {
    tr.setNodeAttribute(pos, "suggestion", null);
    return;
  }
  tr.setNodeMarkup(pos, type, { ...suggestion.fromAttrs, blockId: node.attrs.blockId ?? null, suggestion: null });
}

/** One transaction that accepts or rejects every id, mapped from the end so positions stay valid. */
export function applySuggestions(state: EditorState, ids: readonly string[], action: "accept" | "reject"): Transaction | null {
  const ops = ids.flatMap((id) => [...removalOps(state, id, action), ...markOps(state, id, action), ...blockOps(state, id, action)]);
  if (!ops.length) return null;
  const tr = state.tr.setMeta(SUGGESTION_META, true);
  ops.sort((a, b) => b.pos - a.pos);
  for (const op of ops) op.apply(tr);
  return tr;
}
