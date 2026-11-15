import { Mark, mergeAttributes, type Editor } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";
import type { ShortcutBinding } from "../../../editor-core/commands/shortcuts";
import { flushDomSelection } from "../../../editor-core/view/flushSelection";
import { shortcutKeys } from "../../../editor-core/commands/shortcuts";
import { createMemoryCommentStore, createYjsCommentStore, type YDocLike } from "./commentStore";
import type { CommentAuthor, CommentStore, CommentThread } from "./commentTypes";
import {
  COMMENT_MARK,
  commentPluginKey,
  createCommentPlugin,
  threadIdsAt,
  threadRange,
  type CommentActiveSource,
  type CommentMeta,
  type CommentRange,
} from "./commentPlugin";
import "./comments.css";

/** A person offered after `@` in a comment. */
export interface CommentMentionItem {
  id: string;
  label: string;
}

export type FetchCommentMentions = (query: string) => CommentMentionItem[] | Promise<CommentMentionItem[]>;

export interface CommentsOptions {
  /** The signed-in user. `null` means nobody can comment. */
  getCurrentUser: (editor: Editor) => CommentAuthor | null;
  /**
   * Where threads live. Defaults to a `Y.Map` on the collaboration document
   * when collaboration is installed, else memory (lost on reload; pass
   * `createMemoryCommentStore({ onChange })` to save them).
   */
  storage?: CommentStore | ((editor: Editor) => CommentStore);
  onCreate?: (thread: CommentThread, editor: Editor) => void;
  onResolve?: (thread: CommentThread, editor: Editor) => void;
  /** `@` suggestions in comments. Defaults to the mentions add-on's list when it is installed. `false` turns them off. */
  mentions?: FetchCommentMentions | false;
  /** Who may add, reply, and resolve. Defaults to editable editors only. Pass `true` to let read-only viewers comment. */
  canComment?: boolean | ((editor: Editor) => boolean);
  /** Opens the composer for the selection, or the thread under the caret. Default `Mod-Alt-m`. */
  shortcut?: ShortcutBinding;
  /** Exported HTML and Markdown: `"drop"` (default) removes comments; `"footnotes"` numbers them and lists them at the end. */
  exportAs?: "drop" | "footnotes";
}

export interface CommentsStorage {
  store: CommentStore | null;
  options: CommentsOptions | null;
}

declare module "@tiptap/core" {
  interface Storage {
    comment: CommentsStorage;
  }
  interface Commands<ReturnType> {
    comment: {
      /** Opens the composer for a non-empty selection, or the open thread under the caret. */
      startComment: () => ReturnType;
      /** Closes the composer without saving. */
      cancelComment: () => ReturnType;
      /** Opens (or with `null`, closes) a thread. `sidebar` highlights it without the popover; `keyboard` moves focus into it. */
      setActiveCommentThread: (threadId: string | null, source?: CommentActiveSource) => ReturnType;
      /** Removes a thread's highlight from the document. The thread stays in the store. */
      unsetCommentMark: (threadId: string) => ReturnType;
    };
  }
}

function newId(): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export { newId as newCommentId };

function collaborationDoc(editor: Editor): YDocLike | null {
  const extension = editor.extensionManager.extensions.find((item) => item.name === "collaboration");
  const doc = (extension?.options as { document?: YDocLike | null } | undefined)?.document;
  return doc ?? null;
}

let warnedMissingUser = false;

function warnMissingUser() {
  if (warnedMissingUser || process.env.NODE_ENV === "production") return;
  warnedMissingUser = true;
  console.warn("comments() requires getCurrentUser.");
}

/** The comments add-on's state for this editor, or null when it is not installed. */
export function commentsOf(editor: Editor | null | undefined): { store: CommentStore; options: CommentsOptions } | null {
  const slot = editor?.storage.comment;
  if (!slot?.store || !slot.options) return null;
  return { store: slot.store, options: slot.options };
}

export function canComment(editor: Editor): boolean {
  const comments = commentsOf(editor);
  if (!comments) return false;
  const rule = comments.options.canComment;
  const allowed = typeof rule === "function" ? rule(editor) : (rule ?? editor.isEditable);
  return allowed && comments.options.getCurrentUser(editor) !== null;
}

/** Whether the comment mark can sit on every inline node in the range (not in code blocks, for example). */
export function rangeAcceptsComment(editor: Editor, range: CommentRange): boolean {
  const type = editor.schema.marks[COMMENT_MARK];
  if (!type || range.from >= range.to) return false;
  let ok = false;
  editor.state.doc.nodesBetween(range.from, range.to, (node, _pos, parent) => {
    if (node.isInline && parent?.type.allowsMarkType(type)) ok = true;
  });
  return ok;
}

function withMeta(tr: Transaction, meta: CommentMeta) {
  tr.setMeta(commentPluginKey, meta).setMeta("addToHistory", false);
}

export function dispatchCommentMeta(editor: Editor, meta: CommentMeta) {
  // Before the state exists, `onCreate` refreshes once instead.
  if (editor.isDestroyed || !editor.state) return;
  editor.view.dispatch(editor.state.tr.setMeta(commentPluginKey, meta).setMeta("addToHistory", false));
}

/**
 * The `comment` mark. `threadId` points at a thread in the store. Several
 * threads can overlap; typing at either edge does not extend the anchor.
 */
export const CommentMark = Mark.create<CommentsOptions, CommentsStorage>({
  name: COMMENT_MARK,
  inclusive: false,
  excludes: "",
  spanning: true,

  addOptions() {
    return { getCurrentUser: () => null };
  },

  addStorage() {
    return { store: null, options: null };
  },

  addAttributes() {
    return {
      threadId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-comment-thread"),
        renderHTML: (attributes) => (attributes.threadId ? { "data-comment-thread": attributes.threadId } : {}),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-comment-thread]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },

  onBeforeCreate() {
    const { storage } = this.options;
    const doc = collaborationDoc(this.editor);
    this.storage.options = this.options;
    this.storage.store =
      typeof storage === "function"
        ? storage(this.editor)
        : (storage ?? (doc ? createYjsCommentStore(doc) : createMemoryCommentStore()));
    if (!this.options.getCurrentUser) warnMissingUser();
    const editor = this.editor;
    // Subscribed now, not in onCreate: Tiptap emits create a tick later and a change in between would be missed.
    const store = this.storage.store;
    const owned = typeof storage !== "function" && storage == null;
    const unsubscribe = store.subscribe(() => dispatchCommentMeta(editor, { type: "refresh" }));
    editor.on("destroy", () => {
      unsubscribe();
      if (owned) store.destroy?.();
    });
  },

  onCreate() {
    // Threads the store loaded before the view existed.
    dispatchCommentMeta(this.editor, { type: "refresh" });
  },

  addProseMirrorPlugins() {
    return [createCommentPlugin(() => this.storage.store, () => this.editor.schema.marks[COMMENT_MARK])];
  },

  addKeyboardShortcuts() {
    const keys = shortcutKeys(this.options.shortcut ?? "Mod-Alt-m");
    return Object.fromEntries(
      keys.map((key) => [
        key,
        () => {
          flushDomSelection(this.editor.view);
          return this.editor.commands.startComment();
        },
      ]),
    );
  },

  addCommands() {
    return {
      startComment:
        () =>
        ({ editor, state, tr, dispatch }) => {
          const { from, to, empty } = state.selection;
          if (empty) {
            const store = this.storage.store;
            const open = threadIdsAt(state.doc, from).filter((id) => store?.get(id)?.status === "open");
            if (open.length === 0) return false;
            if (dispatch) withMeta(tr, { type: "active", threadId: open[0], source: "keyboard" });
            return true;
          }
          if (!canComment(editor) || !rangeAcceptsComment(editor, { from, to })) return false;
          if (dispatch) withMeta(tr, { type: "compose", range: { from, to } });
          return true;
        },
      cancelComment:
        () =>
        ({ tr, dispatch }) => {
          if (dispatch) withMeta(tr, { type: "compose", range: null });
          return true;
        },
      setActiveCommentThread:
        (threadId, source) =>
        ({ tr, dispatch }) => {
          if (dispatch) withMeta(tr, { type: "active", threadId, source });
          return true;
        },
      unsetCommentMark:
        (threadId) =>
        ({ tr, state, dispatch }) => {
          const type = state.schema.marks[COMMENT_MARK];
          if (!type || !threadRange(state.doc, threadId)) return false;
          if (dispatch) tr.removeMark(0, state.doc.content.size, type.create({ threadId }));
          return true;
        },
    };
  },
});
