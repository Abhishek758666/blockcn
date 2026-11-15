import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { documentStatsKey, type DocumentStats } from "../../editor-core/stats/documentStatsExtension";

export type { DocumentStats };

/** The current document and selection counts. Null when stats are turned off. */
export function useDocumentStats(editor: Editor | null): DocumentStats | null {
  return useEditorState({
    editor,
    selector: ({ editor: current }) => (current ? documentStatsKey.getState(current.state) ?? null : null),
  });
}
