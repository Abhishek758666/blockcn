import { useEditorContext } from "@/editor-core/context";
import { AskAIPanel, type AskAIPanelProps } from "@/components/editor/ai/AskAIPanel";

/** Context-wrapped Ask AI panel, reading the editor from `Editor.Root` context. */
export function AskAI(props: Omit<AskAIPanelProps, "editor">) {
  const editor = useEditorContext();
  return <AskAIPanel editor={editor} {...props} />;
}
