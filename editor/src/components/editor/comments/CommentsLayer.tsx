"use client";

import type { Editor } from "@tiptap/core";
import { AnchoredPopover } from "../kit";
import { useEditorContext } from "../../../components/editor/editorContext";
import { useMessages } from "../../../components/editor/messagesContext";
import { useDirection } from "../useDirection";
import { CommentComposer } from "./CommentComposer";
import { CommentThreadView } from "./CommentThreadView";
import { createCommentThread } from "./commentActions";
import { threadRange, type CommentRange } from "./commentPlugin";
import { useCommentThreads, useCommentUi } from "./useComments";

/** Viewport box around a document range, read when the popover positions itself. */
export function rangeRect(editor: Editor, range: CommentRange): DOMRect {
  try {
    const start = editor.view.coordsAtPos(range.from);
    const end = editor.view.coordsAtPos(range.to);
    const top = Math.min(start.top, end.top);
    const bottom = Math.max(start.bottom, end.bottom);
    const left = Math.min(start.left, end.left);
    const right = Math.max(start.right, end.right, left + 1);
    return new DOMRect(left, top, right - left, bottom - top);
  } catch {
    return (editor.view.dom as HTMLElement).getBoundingClientRect();
  }
}

/**
 * The composer for a new comment and the popover for the open thread. It is
 * the add-on's chrome; render it outside `Editor.Chrome` when read-only viewers
 * should see threads too (see `comments({ chrome: false })`).
 */
export function CommentsLayer({ editor: editorProp }: { editor?: Editor }) {
  const editor = useEditorContext(editorProp);
  const messages = useMessages(editor).comments;
  const dir = useDirection(editor);
  const ui = useCommentUi(editor);
  const threads = useCommentThreads(editor);
  const thread = ui.activeThreadId ? threads.find((item) => item.id === ui.activeThreadId) : undefined;
  const showThread = Boolean(thread && ui.activeSource !== "sidebar");
  const composing = ui.composing && ui.canComment ? ui.composing : null;
  const open = Boolean(composing) || showThread;

  if (!open) return null;
  const close = () => {
    if (composing) editor.commands.cancelComment();
    else editor.commands.setActiveCommentThread(null);
  };

  return (
    <AnchoredPopover
      getRect={() => {
        if (editor.isDestroyed) return new DOMRect();
        const range = composing ?? (ui.activeThreadId ? threadRange(editor.state.doc, ui.activeThreadId) : null);
        return range ? rangeRect(editor, range) : new DOMRect();
      }}
      onClose={close}
      // A click in the text keeps the caret there; the keyboard command and the composer move focus in.
      focusOnOpen={Boolean(composing) || ui.activeSource === "keyboard"}
      onCloseFocus={() => {
        if (!editor.isDestroyed) editor.view.focus();
      }}
      // A click in the document decides the next thread itself (see the plugin's handleClick).
      keepOpenOnPress={(target) => !composing && editor.view.dom.contains(target)}
      dir={dir}
      aria-label={composing ? messages.composerLabel : messages.title}
      data={{ "data-blockcn-comments": "" }}
      className="w-80 max-w-[calc(100vw-16px)] gap-2 p-3"
    >
      {composing ? (
        <CommentComposer
          editor={editor}
          label={messages.composerLabel}
          placeholder={messages.placeholder}
          submitLabel={messages.submit}
          autoFocus
          onSubmit={(body) => {
            createCommentThread(editor, body, composing);
          }}
          onCancel={close}
        />
      ) : thread ? (
        <CommentThreadView
          editor={editor}
          thread={thread}
          canComment={ui.canComment}
          autoFocus={ui.activeSource === "keyboard"}
        />
      ) : null}
    </AnchoredPopover>
  );
}
