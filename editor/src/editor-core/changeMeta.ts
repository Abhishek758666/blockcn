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
