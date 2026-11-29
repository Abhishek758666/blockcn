import { mathExport } from "./mathSerialize";
import { type Editor } from "@tiptap/core";
import type { KatexOptions } from "katex";
import { Sigma } from "lucide-react";
import { BlockMath, findMathNear, InlineMath, openMathEditor } from "./mathNodes";
import type { TopLevelBlock, TurnIntoItem } from "../../../editor-core/commands/blockCommands";
import {
  SLASH_CATEGORY_ADVANCED,
  SLASH_CATEGORY_ORDER,
  type SlashCategory,
} from "../../../editor-core/slash/items";

/** Math keeps only the block's text as LaTeX, so only textblocks qualify. */
const canTurnIntoMath = (_editor: Editor, block: TopLevelBlock) => block.node.isTextblock;

function replaceWithBlockMath(editor: Editor, block: TopLevelBlock) {
  if (!canTurnIntoMath(editor, block)) return;
  const latex = block.node.textContent || "x";
  editor
    .chain()
    .focus()
    .insertContentAt({ from: block.pos, to: block.end }, {
      type: "blockMath",
      attrs: { latex },
    })
    .run();
  openInserted(editor, block.pos, "blockMath");
}

/**
 * Opens the LaTeX field of a just-inserted math node. Waits a frame so the
 * slash menu finishes closing first; focusing the field mid-command would
 * blur the editor while the menu still holds the old range.
 */
function openInserted(editor: Editor, near: number, typeName: string) {
  requestAnimationFrame(() => {
    if (editor.isDestroyed) return;
    const pos = findMathNear(editor, near, typeName);
    if (pos != null) openMathEditor(editor, pos);
  });
}

const MATH_TURN_INTO: TurnIntoItem[] = [
  {
    id: "blockMath",
    label: "Math block",
    icon: Sigma,
    isActive: (editor) => editor.isActive("blockMath"),
    canApply: canTurnIntoMath,
    apply: replaceWithBlockMath,
  },
];

export interface MathOptions {
  /** Merged over `{ throwOnError: false }`. */
  katexOptions?: KatexOptions;
}

export function createMathExtensions(options: MathOptions = {}) {
  const katexOptions = { throwOnError: false, ...options.katexOptions };
  return [
    BlockMath.configure({ katexOptions }).extend({
      onCreate() {
        this.editor.commands.registerTurnInto?.(MATH_TURN_INTO);
      },
    }),
    InlineMath.configure({ katexOptions }),
    mathExport,
  ];
}

export const mathExtensions = createMathExtensions();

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
        openInserted(editor, range.from, "inlineMath");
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
        openInserted(editor, range.from, "blockMath");
      },
    },
  ],
};
