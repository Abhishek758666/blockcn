import "@/editor-core/blocks/extension";
import type { Editor } from "@tiptap/core";

/** Inserts a paragraph after the first block. One call is one undo step. */
export function appendParagraph(editor: Editor, text: string) {
  const first = editor.blocks.document[0];
  if (!first?.id) return false;
  return editor.blocks.insertBlocks([{ type: "paragraph", text }], first.id, "after");
}
