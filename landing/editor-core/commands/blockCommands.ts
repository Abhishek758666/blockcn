import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import type { BlockType } from "@/editor-core/schema/types";

export interface TopLevelBlock {
  node: PMNode;
  /** Position immediately before the block's opening tag. */
  pos: number;
  /** Position immediately after the block's closing tag. */
  end: number;
}

/** Resolves the top-level block (direct child of the doc) containing `pos`, regardless of nesting depth. */
export function getTopLevelBlockAt(view: EditorView, pos: number): TopLevelBlock | null {
  if (pos < 0 || pos > view.state.doc.content.size) return null;
  const $pos = view.state.doc.resolve(pos);
  if ($pos.depth < 1) return null;
  const blockPos = $pos.before(1);
  const node = $pos.node(1);
  return { node, pos: blockPos, end: blockPos + node.nodeSize };
}

export function insertParagraphAfter(editor: Editor, block: TopLevelBlock) {
  editor
    .chain()
    .focus()
    .insertContentAt(block.end, { type: "paragraph" })
    .setTextSelection(block.end + 1)
    .run();
}

export function deleteBlock(editor: Editor, block: TopLevelBlock) {
  editor.chain().focus().deleteRange({ from: block.pos, to: block.end }).run();
}

export function duplicateBlock(editor: Editor, block: TopLevelBlock) {
  editor
    .chain()
    .focus()
    .insertContentAt(block.end, block.node.toJSON())
    .run();
}

const TEXT_LIKE_TURN_INTO: Partial<Record<BlockType, (editor: Editor) => void>> = {
  paragraph: (editor) => editor.chain().setParagraph().run(),
  heading1: (editor) => editor.chain().setNode("heading", { level: 1 }).run(),
  heading2: (editor) => editor.chain().setNode("heading", { level: 2 }).run(),
  heading3: (editor) => editor.chain().setNode("heading", { level: 3 }).run(),
  bulletList: (editor) => editor.chain().toggleBulletList().run(),
  orderedList: (editor) => editor.chain().toggleOrderedList().run(),
  taskList: (editor) => editor.chain().toggleTaskList().run(),
  blockquote: (editor) => editor.chain().toggleBlockquote().run(),
  codeBlock: (editor) => editor.chain().toggleCodeBlock().run(),
};

/** Block types that can be converted into from an existing text block via the side menu. */
export const TURN_INTO_TYPES = Object.keys(TEXT_LIKE_TURN_INTO) as BlockType[];

export function turnBlockInto(editor: Editor, block: TopLevelBlock, type: BlockType) {
  const apply = TEXT_LIKE_TURN_INTO[type];
  if (!apply) return;
  editor.chain().focus().setTextSelection(block.pos + 1).run();
  apply(editor);
}
