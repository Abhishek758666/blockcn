/**
 * Transaction meta for document steps that aren't edits, such as re-rendering
 * a code block once its grammar loads. `onChange` and `useAutosave` skip them.
 * Pair it with `addToHistory: false`.
 */
export const NOT_AN_EDIT_META = "blockcnNotAnEdit";
