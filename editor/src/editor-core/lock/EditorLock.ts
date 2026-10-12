import { Extension, type Editor } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    editorLock: {
      /** Blocks local edits until every owner that locked it has unlocked it. */
      lockEditor: (owner: string) => ReturnType;
      unlockEditor: (owner: string) => ReturnType;
    };
  }
}

type LockMeta = { lock: string } | { unlock: string };

export const editorLockPluginKey = new PluginKey<string[]>("editorLock");

// y-tiptap's `new PluginKey("y-sync")` stores its transaction meta under this
// key. Matched by string so editor-core doesn't depend on Yjs; letting these
// through keeps collaborators' edits (and Yjs undo replays) flowing while the
// local user is locked, which is what keeps every copy of the doc in sync.
const REMOTE_SYNC_META = "y-sync$";

// Housekeeping transactions (e.g. the URL sanitizer) that must apply even while
// the user is locked out. Set it with `allowWhileLocked(tr)`.
const LOCK_BYPASS_META = "blockcnLockBypass";

/** Lets a non-user transaction through EditorLock's filter. */
export function allowWhileLocked<T extends { setMeta(key: string, value: unknown): T }>(tr: T): T {
  return tr.setMeta(LOCK_BYPASS_META, true);
}

const NAVIGATION_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "Escape",
  "Tab",
]);

export function isEditorLocked(source: Editor | EditorState): boolean {
  const state = "state" in source ? source.state : source;
  return (editorLockPluginKey.getState(state)?.length ?? 0) > 0;
}

/**
 * Read-only mode that, unlike `editor.setEditable(false)`, keeps the editor
 * "editable" as far as the rest of the UI is concerned — so panels living in
 * `Editor.Chrome` (e.g. the Ask AI panel driving the lock) stay mounted.
 */
export const EditorLock = Extension.create({
  name: "editorLock",

  addCommands() {
    return {
      lockEditor:
        (owner) =>
        ({ tr, dispatch }) => {
          if (dispatch) dispatch(tr.setMeta(editorLockPluginKey, { lock: owner } satisfies LockMeta));
          return true;
        },
      unlockEditor:
        (owner) =>
        ({ tr, dispatch }) => {
          if (dispatch) dispatch(tr.setMeta(editorLockPluginKey, { unlock: owner } satisfies LockMeta));
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    const locked = (state: EditorState) => isEditorLocked(state);

    return [
      new Plugin<string[]>({
        key: editorLockPluginKey,
        state: {
          init: () => [],
          apply(tr, owners) {
            const meta = tr.getMeta(editorLockPluginKey) as LockMeta | undefined;
            if (!meta) return owners;
            if ("lock" in meta) {
              return owners.includes(meta.lock) ? owners : [...owners, meta.lock];
            }
            return owners.filter((owner) => owner !== meta.unlock);
          },
        },
        filterTransaction(tr, state) {
          if (!tr.docChanged || !locked(state)) return true;
          return Boolean(tr.getMeta(REMOTE_SYNC_META) || tr.getMeta(LOCK_BYPASS_META));
        },
        props: {
          attributes: (state): Record<string, string> =>
            locked(state) ? { "data-locked": "true" } : {},
          // Stop input at the DOM level too — rejecting the transaction alone
          // can leave typed characters in the DOM out of sync with the doc.
          handleTextInput: (view) => locked(view.state),
          handlePaste: (view) => locked(view.state),
          handleDrop: (view) => locked(view.state),
          handleKeyDown(view, event) {
            if (!locked(view.state)) return false;
            if (NAVIGATION_KEYS.has(event.key)) return false;
            const mod = event.metaKey || event.ctrlKey;
            // Copy / select-all stay available; everything else (incl. Yjs
            // undo, which would otherwise slip through as a remote change) is blocked.
            if (mod && (event.key === "c" || event.key === "a")) return false;
            return true;
          },
        },
      }),
    ];
  },
});
