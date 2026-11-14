import { Extension, type Editor } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { collaborationDoc } from "./versionSnapshot";
import { createVersionsHandle, type VersionsHandle, type VersionsOptions } from "./versionHandle";

declare module "@tiptap/core" {
  interface Storage {
    /** Mutated in place. Replacing the object would not update `editor.storage`. */
    versions: { handle: VersionsHandle | null };
  }
}

let warned = false;

function warnMissing(options: VersionsOptions) {
  if (warned || process.env.NODE_ENV === "production") return;
  if (options.storage && typeof options.getCurrentUser === "function") return;
  warned = true;
  console.warn("versions() requires storage and getCurrentUser.");
}

/**
 * Snapshots the document on a timer. Collaborative editors store a Yjs snapshot
 * and turn garbage collection off. Local editors store JSON.
 */
export const Versions = Extension.create<VersionsOptions, { handle: VersionsHandle | null }>({
  name: "versions",

  addStorage() {
    return { handle: null };
  },

  onBeforeCreate() {
    warnMissing(this.options);
    const doc = collaborationDoc(this.editor);
    // Too late for deletes that already happened. Pass `gc: false` to
    // `useCollaboration` so the document is created this way.
    if (doc) doc.gc = false;
    this.storage.handle = createVersionsHandle(this.editor, this.options);
  },

  onCreate() {
    this.storage.handle?.start();
  },

  onDestroy() {
    this.storage.handle?.stop();
    this.storage.handle = null;
  },

  addProseMirrorPlugins() {
    const storage = this.storage;
    return [
      new Plugin({
        appendTransaction(transactions) {
          storage.handle?.note(transactions);
          return null;
        },
      }),
    ];
  },
});

/** The versions handle for an editor, or null when the add-on is not installed. */
export function versionsOf(editor: Editor | null | undefined): VersionsHandle | null {
  return editor?.storage.versions?.handle ?? null;
}

/** The versions extension, without the history panel. */
export function createVersionExtensions(options: VersionsOptions) {
  return [Versions.configure(options)];
}
