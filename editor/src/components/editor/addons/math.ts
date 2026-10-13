import { mathExport } from "./mathSerialize";
import "katex/dist/katex.min.css";
import { InputRule, type Editor } from "@tiptap/core";
import { Mathematics } from "@tiptap/extension-mathematics";
import type { KatexOptions } from "katex";
import { Sigma } from "lucide-react";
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
  return [
    Mathematics.configure({
      katexOptions: { throwOnError: false, ...options.katexOptions },
    }).extend({
      addInputRules() {
        return [
          new InputRule({
            find: /^\$\$ $/,
            handler: ({ state, range }) => {
              const block = state.schema.nodes.blockMath;
              if (!block) return null;
              const $from = state.doc.resolve(range.from);
              const node = block.create({ latex: "" });
              if ($from.parent.isTextblock && range.from === $from.start() && range.to === $from.end()) {
                state.tr.replaceWith($from.before(), $from.after(), node);
              } else {
                state.tr.replaceWith(range.from, range.to, node);
              }
            },
          }),
          new InputRule({
            find: /(?<!\$)\$([^$\n]+?)\$(?!\$)$/,
            handler: ({ state, range, match }) => {
              const inline = state.schema.nodes.inlineMath;
              if (!inline) return null;
              const latex = match[1];
              if (!latex) return null;
              state.tr.replaceWith(range.from, range.to, inline.create({ latex }));
            },
          }),
        ];
      },
      onCreate() {
        this.editor.commands.registerTurnInto?.(MATH_TURN_INTO);
      },
    }),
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
