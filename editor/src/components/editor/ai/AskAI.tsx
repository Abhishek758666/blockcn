import type { Editor } from "@tiptap/core";
import { useEditorContext } from "@/editor-core/context";
import { AskAIPanel, type AskAIPanelProps } from "@/components/editor/ai/AskAIPanel";

/** Ask AI panel. `editor` overrides the `Editor` context. */
export function AskAI({ editor, ...props }: Omit<AskAIPanelProps, "editor"> & { editor?: Editor }) {
  const resolved = useEditorContext(editor);
  return <AskAIPanel editor={resolved} {...props} />;
}
