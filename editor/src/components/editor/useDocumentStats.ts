import type { Editor } from "@tiptap/core";
import { useEffect, useState } from "react";
import { documentStatsKey, type DocumentStats } from "../../editor-core/stats/documentStatsExtension";

export type { DocumentStats };

export interface UseDocumentStatsOptions {
  /**
   * Update at most this often while the document changes, in milliseconds.
   * The last change always shows. 0 (the default) updates on every change.
   */
  throttleMs?: number;
}

function read(editor: Editor | null): DocumentStats | null {
  return editor && !editor.isDestroyed ? (documentStatsKey.getState(editor.state) ?? null) : null;
}

function sameStats(a: DocumentStats | null, b: DocumentStats | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.words === b.words &&
    a.characters === b.characters &&
    a.charactersNoSpaces === b.charactersNoSpaces &&
    a.blocks === b.blocks &&
    a.readingTimeMinutes === b.readingTimeMinutes &&
    a.remaining === b.remaining &&
    a.selection?.words === b.selection?.words &&
    a.selection?.characters === b.selection?.characters &&
    a.selection?.charactersNoSpaces === b.selection?.charactersNoSpaces
  );
}

/**
 * The current document and selection counts. Null when stats are turned off.
 * A component re-renders only when a count changes; with `throttleMs`, at
 * most that often while typing.
 */
export function useDocumentStats(editor: Editor | null, { throttleMs = 0 }: UseDocumentStatsOptions = {}): DocumentStats | null {
  const [stats, setStats] = useState(() => read(editor));

  useEffect(() => {
    if (!editor) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no editor, no stats
      setStats(null);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    let last = 0;
    const update = () => {
      timer = null;
      last = performance.now();
      const next = read(editor);
      setStats((current) => (sameStats(current, next) ? current : next));
    };
    const onTransaction = () => {
      if (timer) return;
      const wait = throttleMs - (performance.now() - last);
      if (wait <= 0) update();
      else timer = setTimeout(update, wait);
    };
    update();
    editor.on("transaction", onTransaction);
    return () => {
      if (timer) clearTimeout(timer);
      editor.off("transaction", onTransaction);
    };
  }, [editor, throttleMs]);

  return stats;
}
