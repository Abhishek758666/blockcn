import { useEffect, useState, useSyncExternalStore } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { canComment, commentsOf } from "./commentExtension";
import { commentPluginKey, threadIdsInDoc, type CommentActiveSource, type CommentRange } from "./commentPlugin";
import type { CommentThread } from "./commentTypes";

const NO_THREADS: readonly CommentThread[] = [];
const noop = () => () => {};

/** Every thread in this editor's store, re-rendering when one changes. */
export function useCommentThreads(editor: Editor | null): readonly CommentThread[] {
  const store = commentsOf(editor)?.store;
  return useSyncExternalStore(
    store ? store.subscribe : noop,
    store ? store.list : () => NO_THREADS,
    store ? store.list : () => NO_THREADS,
  );
}

export interface CommentUiState {
  activeThreadId: string | null;
  activeSource: CommentActiveSource;
  composing: CommentRange | null;
  canComment: boolean;
}

/** The open thread, the composer's range, and whether the current user may comment. */
export function useCommentUi(editor: Editor): CommentUiState {
  return useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const state = commentPluginKey.getState(current.state);
      return {
        activeThreadId: state?.activeThreadId ?? null,
        activeSource: state?.activeSource ?? "click",
        composing: state?.composing ?? null,
        canComment: canComment(current),
      };
    },
    equalityFn: (a, b) =>
      a?.activeThreadId === b?.activeThreadId &&
      a?.activeSource === b?.activeSource &&
      a?.canComment === b?.canComment &&
      a?.composing?.from === b?.composing?.from &&
      a?.composing?.to === b?.composing?.to,
  }) as CommentUiState;
}

/** Thread ids anchored in the document, in document order. Re-read after edits settle. */
export function useAnchoredThreadIds(editor: Editor, delay = 150): string[] {
  const [ids, setIds] = useState(() => threadIdsInDoc(editor.state.doc));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = () => {
      if (editor.isDestroyed) return;
      const next = threadIdsInDoc(editor.state.doc);
      setIds((prev) => (prev.length === next.length && prev.every((id, index) => id === next[index]) ? prev : next));
    };
    const schedule = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (!transaction.docChanged) return;
      clearTimeout(timer);
      timer = setTimeout(read, delay);
    };
    read();
    editor.on("transaction", schedule);
    return () => {
      clearTimeout(timer);
      editor.off("transaction", schedule);
    };
  }, [editor, delay]);
  return ids;
}
