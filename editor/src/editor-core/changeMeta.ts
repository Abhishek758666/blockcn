import type { EditorState } from "@tiptap/pm/state";

/**
 * Transaction meta for document steps that aren't edits, such as re-rendering
 * a code block once its grammar loads. `onChange` and `useAutosave` skip them.
 * Pair it with `addToHistory: false`.
 */
export const NOT_AN_EDIT_META = "blockcnNotAnEdit";

/**
 * Set by the suggestions add-on on the transaction that records a tracked
 * change. A character or word limit must let it through, or the edit it
 * belongs to is stored with no suggestion.
 */
export const SUGGESTION_META = "blockcnSuggestion";

/**
 * A plugin spec field, `(state) => boolean`: true while this plugin records
 * edits one change at a time (the suggestions add-on in suggesting mode).
 * Commands that would otherwise batch many changes into one step make one
 * step per change then, so each is recorded.
 */
export const TRACKS_EDITS = "blockcnTracksEdits";

export function editsAreTracked(state: EditorState): boolean {
  return state.plugins.some((plugin) => {
    const tracks = plugin.spec[TRACKS_EDITS] as ((current: EditorState) => boolean) | undefined;
    return tracks?.(state) === true;
  });
}
