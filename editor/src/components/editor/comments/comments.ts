import type { Extensions, JSONContent } from "@tiptap/core";
import { bindExportRegistry } from "../../../lib/export/registry";
import { CommentMark, commentsOf, type CommentsOptions } from "./commentExtension";
import { commentFootnotes, stripCommentMarks } from "./commentFootnotes";

export { CommentMark, canComment, commentsOf } from "./commentExtension";
export type { CommentMentionItem, CommentsOptions, FetchCommentMentions } from "./commentExtension";
export { createMemoryCommentStore, createYjsCommentStore, type MemoryCommentStoreOptions, type YDocLike, type YMapLike } from "./commentStore";
export type { CommentAuthor, CommentEntry, CommentStore, CommentThread, CommentThreadStatus } from "./commentTypes";
export { commentFootnotes, commentPlainText, stripCommentMarks, type CommentFootnotesOptions } from "./commentFootnotes";
export {
  createCommentThread,
  deleteComment,
  deleteThread,
  editComment,
  reopenThread,
  replyToThread,
  resolveThread,
} from "./commentActions";
export { commentPluginKey, threadIdsInDoc, threadRange } from "./commentPlugin";

/** Export hook: drops comment marks, or turns them into footnotes when `exportAs: "footnotes"`. */
export function prepareCommentExport(doc: JSONContent, editor: Parameters<typeof commentsOf>[0]): JSONContent {
  const comments = commentsOf(editor);
  if (comments?.options.exportAs === "footnotes") return commentFootnotes(doc, comments.store.list());
  return stripCommentMarks(doc);
}

/** The `comment` mark, its plugin, and the export hook. Use the `comments()` preset to get the chrome too. */
export function createCommentExtensions(options: CommentsOptions): Extensions {
  return [
    CommentMark.configure(options),
    bindExportRegistry("comments", { serializers: {}, prepareDoc: (doc, editor) => prepareCommentExport(doc, editor) }),
  ];
}
