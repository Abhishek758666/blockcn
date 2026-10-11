import "katex/dist/katex.min.css";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Sigma } from "lucide-react";
import type { Editor } from "@tiptap/core";
import type { TopLevelBlock, TurnIntoItem } from "@/editor-core/commands/blockCommands";
import {
  SLASH_CATEGORY_ADVANCED,
  SLASH_CATEGORY_ORDER,
  type SlashCategory,
} from "@/editor-core/slash/items";

function replaceWithBlockMath(editor: Editor, block: TopLevelBlock) {
  const latex = block.node.textContent || "x";
  editor
    .chain()
    .focus()
    .insertContentAt({ from: block.pos, to: block.end }, {
      type: "blockMath",
      attrs: { latex },
    })
    .run();
}

export const MATH_TURN_INTO: TurnIntoItem[] = [
  {
    id: "blockMath",
    label: "Math block",
    icon: Sigma,
    isActive: (editor) => editor.isActive("blockMath"),
    apply: replaceWithBlockMath,
  },
];

export const mathExtensions = [
  Mathematics.configure({
    katexOptions: { throwOnError: false },
  }).extend({
    onCreate() {
      this.editor.commands.registerTurnInto?.(MATH_TURN_INTO);
    },
  }),
];

export const MATH_SLASH_CATEGORY: SlashCategory = {
  id: SLASH_CATEGORY_ADVANCED,
  title: "Advanced",
  order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED],
  items: [
    {
      id: "inlineMath",
      type: "inlineMath",
      label: "Inline math",
      description: "A KaTeX expression in the line",
      keywords: ["math", "katex", "latex", "inline", "advanced"],
      icon: Sigma,
      category: SLASH_CATEGORY_ADVANCED,
      command: (editor, range) => {
        editor.chain().focus().deleteRange(range).insertInlineMath({ latex: "x" }).run();
      },
    },
    {
      id: "blockMath",
      type: "blockMath",
      label: "Math block",
      description: "A KaTeX block",
      keywords: ["math", "katex", "latex", "equation", "advanced"],
      icon: Sigma,
      category: SLASH_CATEGORY_ADVANCED,
      command: (editor, range) => {
        editor.chain().focus().deleteRange(range).insertBlockMath({ latex: "E = mc^2" }).run();
      },
    },
  ],
};
