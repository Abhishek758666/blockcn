import type { EditorState, Transaction } from "@tiptap/pm/state";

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

// y-tiptap's transaction meta key (see EditorLock).
const REMOTE_SYNC_META = "y-sync$";

/**
 * Whether a y-tiptap transaction came from a collaborator. Its sync plugin
 * marks every change it applies from Yjs, including this client's own Yjs
 * undo/redo; those carry `isUndoRedoOperation` (the Yjs transaction's origin
 * is a `Y.UndoManager`, which only ever replays this client's changes), so
 * they count as local.
 */
function isRemoteSync(tr: Transaction): boolean {
  const meta = tr.getMeta(REMOTE_SYNC_META) as { isChangeOrigin?: boolean; isUndoRedoOperation?: boolean } | undefined;
  return Boolean(meta) && !meta?.isUndoRedoOperation;
}

/**
 * Whether a dispatched transaction (with whatever plugins appended to it)
 * changed the document locally. Collaborators' changes don't count unless
 * `includeRemote`; local Yjs undo/redo does. Steps marked `NOT_AN_EDIT_META`
 * (e.g. re-highlighting) never count.
 */
export function isLocalDocChange(
  transaction: Transaction,
  appended: readonly Transaction[] = [],
  includeRemote = false,
): boolean {
  return [transaction, ...appended].some(
    (tr) => tr.docChanged && !tr.getMeta(NOT_AN_EDIT_META) && (includeRemote || !isRemoteSync(tr)),
  );
}

export function editsAreTracked(state: EditorState): boolean {
  return state.plugins.some((plugin) => {
    const tracks = plugin.spec[TRACKS_EDITS] as ((current: EditorState) => boolean) | undefined;
    return tracks?.(state) === true;
  });
}
