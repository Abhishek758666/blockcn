import type { EditorState, Transaction } from "@tiptap/pm/state";
import { suggestionBlocks, suggestionMarkRanges } from "./suggestionModel";
import { SUGGESTION_META, type BlockSuggestion } from "./suggestionTypes";

interface Op {
  pos: number;
  apply: (tr: Transaction) => void;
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
  const pieces = [
    ...suggestionMarkRanges(state.doc).filter((range) => range.id === id && range.kind === kind),
    ...suggestionBlocks(state.doc)
      .filter((block) => block.id === id && block.suggestion.kind === kind)
      .map((block) => ({ from: block.pos, to: block.pos + block.size, splitText: block.suggestion.splitText === true })),
  ].sort((a, b) => a.from - b.from);
  const spans: Array<{ from: number; to: number; splitText?: boolean }> = [];
  for (const piece of pieces) {
    const last = spans[spans.length - 1];
    const splitText = "splitText" in piece && piece.splitText;
    if (last && piece.from <= last.to) last.to = Math.max(last.to, piece.to);
    else if (last && state.doc.textBetween(last.to, piece.from, "", "\uFFFC") === "") last.to = piece.to;
    else spans.push({ from: piece.from, to: piece.to });
    if (splitText) spans[spans.length - 1]!.splitText = true;
  }
  // Removing blocks that split a text block (a list pasted mid-paragraph) also
  // removes the split: the span reaches into the halves, so the delete joins them.
  for (const span of spans) {
    if (action !== "reject" || !span.splitText) continue;
    const before = state.doc.resolve(span.from).nodeBefore;
    const after = state.doc.resolve(span.to).nodeAfter;
    if (before?.isTextblock && after?.isTextblock) {
      span.from -= 1;
      span.to += 1;
    }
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
