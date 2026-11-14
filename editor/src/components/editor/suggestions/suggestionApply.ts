import type { EditorState, Transaction } from "@tiptap/pm/state";
import { suggestionBlocks, suggestionMarkRanges } from "./suggestionModel";
import { SUGGESTION_META, type BlockSuggestion } from "./suggestionTypes";

interface Op {
  pos: number;
  apply: (tr: Transaction) => void;
}

function markOps(state: EditorState, id: string, action: "accept" | "reject"): Op[] {
  return suggestionMarkRanges(state.doc)
    .filter((range) => range.id === id)
    .map((range) => {
      const removeText = (action === "accept" && range.kind === "delete") || (action === "reject" && range.kind === "insert");
      return {
        pos: range.from,
        apply: (tr: Transaction) => {
          const from = tr.mapping.map(range.from, 1);
          const to = tr.mapping.map(range.to, -1);
          if (to <= from) return;
          if (removeText) tr.delete(from, to);
          else {
            const type = state.schema.marks[range.kind === "insert" ? "suggestionInsert" : "suggestionDelete"];
            if (type) tr.removeMark(from, to, type);
          }
        },
      };
    });
}

function blockOps(state: EditorState, id: string, action: "accept" | "reject"): Op[] {
  return suggestionBlocks(state.doc)
    .filter((block) => block.id === id)
    .map((block) => ({
      pos: block.pos,
      apply: (tr: Transaction) => {
        const suggestion = block.suggestion;
        const pos = tr.mapping.map(block.pos, 1);
        const remove = (action === "accept" && suggestion.kind === "delete") || (action === "reject" && suggestion.kind === "insert");
        if (remove) {
          const end = tr.mapping.map(block.pos + block.size, -1);
          if (end > pos) tr.delete(pos, end);
          return;
        }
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
  const ops = ids.flatMap((id) => [...markOps(state, id, action), ...blockOps(state, id, action)]);
  if (!ops.length) return null;
  const tr = state.tr.setMeta(SUGGESTION_META, true);
  ops.sort((a, b) => b.pos - a.pos);
  for (const op of ops) op.apply(tr);
  return tr;
}
