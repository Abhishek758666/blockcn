import type { Editor } from "@tiptap/core";
import { Pin } from "@/components/editor/icons";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";

/** `FormattingToolbar.Button` joins the same roving tabindex as Bold and Italic. */
export function PinButton({ editor }: { editor: Editor }) {
  return (
    <FormattingToolbar editor={editor}>
      <FormattingToolbar.Bold />
      <FormattingToolbar.Button icon={Pin} label="Pin" onClick={() => editor.chain().focus().run()} />
    </FormattingToolbar>
  );
}
