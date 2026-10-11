import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, useEditorState, type NodeViewProps } from "@tiptap/react";
import { ListTree } from "lucide-react";
import type { Editor } from "@tiptap/core";
import type { TopLevelBlock, TurnIntoItem } from "@/editor-core/commands/blockCommands";
import { collectOutline, readOutlineLevels } from "@/editor-core/outline/collectOutline";
import {
  SLASH_CATEGORY_ADVANCED,
  SLASH_CATEGORY_ORDER,
  type SlashCategory,
} from "@/editor-core/slash/items";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tocBlock: {
      insertToc: () => ReturnType;
    };
  }
}

function TocView({ editor }: NodeViewProps) {
  const items = useEditorState({
    editor,
    selector: ({ editor: current }) => collectOutline(current.state.doc, readOutlineLevels()),
  });

  return (
    <NodeViewWrapper className="toc-block" data-toc="" contentEditable={false}>
      <p className="toc-title">Contents</p>
      {items.length === 0 ? (
        <p className="toc-empty">Headings you add will show up here.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id} style={{ marginLeft: (item.depth - 1) * 12 }}>
              <button
                type="button"
                onClick={() => {
                  const dom = editor.view.nodeDOM(item.pos);
                  if (dom instanceof HTMLElement) dom.scrollIntoView({ block: "start" });
                  editor.commands.setTextSelection(item.pos + 1);
                  editor.commands.focus();
                }}
              >
                {item.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </NodeViewWrapper>
  );
}

export const TocBlock = Node.create({
  name: "tocBlock",
  group: "block",
  atom: true,
  selectable: true,

  parseHTML() {
    return [{ tag: "nav[data-toc]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["nav", mergeAttributes(HTMLAttributes, { "data-toc": "" }), "Contents"];
  },

  renderMarkdown() {
    return "";
  },

  addCommands() {
    return {
      insertToc:
        () =>
        ({ commands }) =>
          commands.insertContent({ type: "tocBlock" }),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(TocView);
  },

  onCreate() {
    this.editor.commands.registerTurnInto?.(TOC_TURN_INTO);
  },
});

export const tocExtensions = [TocBlock];

function replaceWithToc(editor: Editor, block: TopLevelBlock) {
  editor.chain().focus().insertContentAt({ from: block.pos, to: block.end }, { type: "tocBlock" }).run();
}

export const TOC_TURN_INTO: TurnIntoItem[] = [
  {
    id: "tocBlock",
    label: "Table of contents",
    icon: ListTree,
    isActive: (editor) => editor.isActive("tocBlock"),
    apply: replaceWithToc,
  },
];

export const TOC_SLASH_CATEGORY: SlashCategory = {
  id: SLASH_CATEGORY_ADVANCED,
  title: "Advanced",
  order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED],
  items: [
    {
      id: "tocBlock",
      type: "tocBlock",
      label: "Table of contents",
      description: "A list of headings in this page",
      keywords: ["toc", "contents", "outline", "advanced"],
      icon: ListTree,
      category: SLASH_CATEGORY_ADVANCED,
      command: (editor, range) => {
        editor.chain().focus().deleteRange(range).insertToc().run();
      },
    },
  ],
};
