import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { NOT_AN_EDIT_META, SUGGESTION_META } from "../changeMeta";
import {
  measureDocument,
  measureSelection,
  parseLimit,
  readingTimeMinutes,
  recount,
  remainingCount,
  sameText,
  type StatsLimit,
} from "./countDocument";
import type { TextStats } from "./countText";

export const documentStatsKey = new PluginKey<DocumentStats>("documentStats");

/** Document totals, and the current selection when it is not a caret. */
export interface DocumentStats extends TextStats {
  blocks: number;
  /** `words / 200`, rounded up. `0` when there are no words. */
  readingTimeMinutes: number;
  /** Characters or words still allowed. Null when there is no limit. */
  remaining: number | null;
  /** Words and characters inside the selection. Null when the selection is empty. */
  selection: TextStats | null;
}

function pack(
  counted: { words: number; characters: number; charactersNoSpaces: number; blocks: number },
  selection: TextStats | null,
  limit: StatsLimit | null,
): DocumentStats {
  return {
    words: counted.words,
    characters: counted.characters,
    charactersNoSpaces: counted.charactersNoSpaces,
    blocks: counted.blocks,
    readingTimeMinutes: readingTimeMinutes(counted.words),
    remaining: remainingCount(limit, counted),
    selection,
  };
}

/**
 * Counts words, characters, and blocks from the ranges a transaction changes.
 * `limit` refuses a transaction that would grow past it. Undo, remote sync,
 * and not-an-edit transactions still apply.
 */
export const DocumentStatsExtension = Extension.create<{ limit: StatsLimit | null }>({
  name: "documentStats",

  addOptions() {
    return { limit: null };
  },

  addProseMirrorPlugins() {
    const limit = this.options.limit;
    return [
      new Plugin<DocumentStats>({
        key: documentStatsKey,
        filterTransaction(tr, state) {
          if (!limit || !tr.docChanged) return true;
          if (tr.getMeta("y-sync$") || tr.getMeta("history$") || tr.getMeta(NOT_AN_EDIT_META) || tr.getMeta(SUGGESTION_META)) return true;
          const prev = documentStatsKey.getState(state);
          if (!prev) return true;
          const next = recount(state.doc, tr, prev);
          const used = limit.mode === "words" ? next.words : next.characters;
          if (used <= limit.max) return true;
          const oldUsed = limit.mode === "words" ? prev.words : prev.characters;
          return used <= oldUsed;
        },
        state: {
          init: (_, state) => {
            const selection = state.selection.empty
              ? null
              : measureSelection(state.doc, state.selection.from, state.selection.to);
            return pack(measureDocument(state.doc), selection, limit);
          },
          apply(tr, prev, _old, state) {
            if (!tr.docChanged) {
              const selection = state.selection.empty ? null : measureSelection(state.doc, state.selection.from, state.selection.to);
              if (sameText(prev.selection, selection)) return prev;
              return { ...prev, selection };
            }
            const counted = recount(tr.before, tr, prev);
            const selection = state.selection.empty ? null : measureSelection(state.doc, state.selection.from, state.selection.to);
            return pack(counted, selection, limit);
          },
        },
      }),
    ];
  },
});

export { parseLimit };
