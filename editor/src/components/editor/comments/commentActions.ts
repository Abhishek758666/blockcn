import type { Editor } from "@tiptap/core";
import { announce } from "../../../editor-core/a11y/announce";
import { getMessages } from "../../../editor-core/i18n/I18n";
import { COMMENT_MARK, commentPluginKey, threadRange, type CommentRange } from "./commentPlugin";
import { canComment, commentsOf, dispatchCommentMeta, newCommentId, rangeAcceptsComment } from "./commentExtension";
import type { CommentEntry, CommentThread } from "./commentTypes";

function entry(editor: Editor, body: string): CommentEntry | null {
  const comments = commentsOf(editor);
  const author = comments?.options.getCurrentUser(editor);
  const text = body.trim();
  if (!author || !text) return null;
  return { id: newCommentId(), author: { ...author }, body: text, createdAt: Date.now(), editedAt: null };
}

/** The range waiting in the composer, or the current selection. */
export function composingRange(editor: Editor): CommentRange | null {
  const pending = commentPluginKey.getState(editor.state)?.composing;
  if (pending) return pending;
  const { from, to } = editor.state.selection;
  return from < to ? { from, to } : null;
}

/**
 * Anchors a new thread on `range` (default: the composer's range or the
 * selection) with `body` as its first comment. Adding the anchor is not an
 * undo step, so undo never orphans a thread.
 */
export function createCommentThread(editor: Editor, body: string, range = composingRange(editor)): CommentThread | null {
  const comments = commentsOf(editor);
  const type = editor.schema.marks[COMMENT_MARK];
  if (!comments || !type || !range || !canComment(editor) || !rangeAcceptsComment(editor, range)) return null;
  const first = entry(editor, body);
  if (!first) return null;
  const thread: CommentThread = {
    id: newCommentId(),
    status: "open",
    quote: editor.state.doc.textBetween(range.from, range.to, " ", " ").slice(0, 280),
    createdAt: first.createdAt,
    comments: [first],
  };
  comments.store.createThread(thread);
  const tr = editor.state.tr
    .addMark(range.from, range.to, type.create({ threadId: thread.id }))
    .setMeta(commentPluginKey, { type: "active", threadId: thread.id, source: "keyboard" })
    .setMeta("addToHistory", false);
  editor.view.dispatch(tr);
  announce(editor, getMessages(editor).comments.created);
  comments.options.onCreate?.(comments.store.get(thread.id) ?? thread, editor);
  return thread;
}

export function replyToThread(editor: Editor, threadId: string, body: string): CommentEntry | null {
  const comments = commentsOf(editor);
  if (!comments?.store.get(threadId) || !canComment(editor)) return null;
  const reply = entry(editor, body);
  if (!reply) return null;
  comments.store.addComment(threadId, reply);
  return reply;
}

/** Whether the current user wrote this comment. */
export function isOwnComment(editor: Editor, comment: CommentEntry): boolean {
  const user = commentsOf(editor)?.options.getCurrentUser(editor);
  return Boolean(user && user.id === comment.author.id);
}

function ownComment(editor: Editor, threadId: string, commentId: string) {
  const comments = commentsOf(editor);
  const comment = comments?.store.get(threadId)?.comments.find((item) => item.id === commentId);
  if (!comments || !comment || !canComment(editor) || !isOwnComment(editor, comment)) return null;
  return { comments, comment };
}

export function editComment(editor: Editor, threadId: string, commentId: string, body: string): boolean {
  const found = ownComment(editor, threadId, commentId);
  const text = body.trim();
  if (!found || !text) return false;
  if (text !== found.comment.body) found.comments.store.updateComment(threadId, commentId, text, Date.now());
  return true;
}

/** Deletes one of your comments. Deleting the last one deletes the thread and its highlight. */
export function deleteComment(editor: Editor, threadId: string, commentId: string): boolean {
  const found = ownComment(editor, threadId, commentId);
  if (!found) return false;
  const thread = found.comments.store.get(threadId);
  if (thread && thread.comments.length <= 1) return deleteThread(editor, threadId);
  found.comments.store.deleteComment(threadId, commentId);
  announce(editor, getMessages(editor).comments.deleted);
  return true;
}

/** Removes the thread from the store and its anchor from the document. */
export function deleteThread(editor: Editor, threadId: string): boolean {
  const comments = commentsOf(editor);
  if (!comments?.store.get(threadId) || !canComment(editor)) return false;
  if (threadRange(editor.state.doc, threadId)) {
    editor.chain().unsetCommentMark(threadId).setMeta("addToHistory", false).run();
  }
  comments.store.deleteThread(threadId);
  announce(editor, getMessages(editor).comments.deleted);
  if (commentPluginKey.getState(editor.state)?.activeThreadId === threadId) dispatchCommentMeta(editor, { type: "active", threadId: null });
  return true;
}

/** Hides the highlight. The thread and its anchor stay, so it can be reopened. */
export function resolveThread(editor: Editor, threadId: string): boolean {
  const comments = commentsOf(editor);
  const thread = comments?.store.get(threadId);
  if (!comments || !thread || thread.status === "resolved" || !canComment(editor)) return false;
  comments.store.setStatus(threadId, "resolved");
  announce(editor, getMessages(editor).comments.resolvedNotice);
  if (commentPluginKey.getState(editor.state)?.activeThreadId === threadId) dispatchCommentMeta(editor, { type: "active", threadId: null });
  comments.options.onResolve?.(comments.store.get(threadId) ?? thread, editor);
  return true;
}

export function reopenThread(editor: Editor, threadId: string): boolean {
  const comments = commentsOf(editor);
  const thread = comments?.store.get(threadId);
  if (!comments || !thread || thread.status === "open" || !canComment(editor)) return false;
  comments.store.setStatus(threadId, "open");
  announce(editor, getMessages(editor).comments.reopened);
  return true;
}
