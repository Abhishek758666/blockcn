"use client";

import { bindExportRegistry } from "../../../lib/export/registry";
import { tocExport, tocSerializersFor } from "./tocSerialize";
import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, useEditorState, type NodeViewProps } from "@tiptap/react";
import { withBlockBoundary } from "../../../components/editor/blockErrorBoundary";
import { ListTree } from "lucide-react";
import type { Editor } from "@tiptap/core";
import type { TopLevelBlock, TurnIntoItem } from "../../../editor-core/commands/blockCommands";
import { useMemo, useSyncExternalStore } from "react";
import { useMessages } from "../../../components/editor/messagesContext";
import {
  collectOutline,
  getOutlineLevels,
  subscribeOutlineLevels,
  type HeadingLevel,
} from "../../../editor-core/outline/collectOutline";
import {
  SLASH_CATEGORY_ADVANCED,
  SLASH_CATEGORY_ORDER,
  type SlashCategory,
} from "../../../editor-core/slash/items";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tocBlock: {
      insertToc: () => ReturnType;
    };
  }
}

function TocView({ editor }: NodeViewProps) {
  const configured = editor.extensionManager.extensions.find((entry) => entry.name === "tocBlock")?.options.levels as
    | HeadingLevel[]
    | undefined;
  // Shared with OutlineNav, so changing the levels there updates this block at once.
  const shared = useSyncExternalStore(subscribeOutlineLevels, getOutlineLevels, getOutlineLevels);
  const levels = configured ?? shared;
  const doc = useEditorState({ editor, selector: ({ editor: current }) => current.state.doc });
  const items = useMemo(() => collectOutline(doc, levels), [doc, levels]);
  const messages = useMessages(editor).toc;
  const untitled = useMessages(editor).outline.untitled;

  return (
    <NodeViewWrapper className="toc-block" data-toc="" contentEditable={false}>
      <p className="toc-title">{messages.title}</p>
      {items.length === 0 ? (
        <p className="toc-empty">{messages.empty}</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id} style={{ marginInlineStart: item.depth * 12 }}>
              <button
                type="button"
                onClick={() => {
                  const dom = editor.view.nodeDOM(item.pos);
                  if (dom instanceof HTMLElement) dom.scrollIntoView({ block: "start" });
                  editor.commands.setTextSelection(item.pos + 1);
                  editor.commands.focus();
                }}
              >
                {item.untitled ? untitled : item.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </NodeViewWrapper>
  );
}

const TocBlock = Node.create({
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
    return ReactNodeViewRenderer(withBlockBoundary(TocView));
  },

  onCreate() {
    this.editor.commands.registerTurnInto?.(TOC_TURN_INTO);
  },
});

export interface TocOptions {
  /** Heading levels this block lists. Omit it to follow the outline's levels. */
  levels?: HeadingLevel[];
}

export function createTocExtensions(options: TocOptions = {}) {
  return [
    TocBlock.extend({
      addOptions() {
        return { levels: options.levels };
      },
    }),
    // Configured levels go into the export too, so it does not depend on the viewer's saved levels.
    options.levels ? bindExportRegistry("toc", { serializers: tocSerializersFor(options.levels) }) : tocExport,
  ];
}

export const tocExtensions = createTocExtensions();

/** The block is replaced outright, so only an empty block (or another contents block) qualifies. */
const canTurnIntoToc = (_editor: Editor, block: TopLevelBlock) =>
  block.node.type.name === "tocBlock" || (block.node.isTextblock && block.node.content.size === 0);

function replaceWithToc(editor: Editor, block: TopLevelBlock) {
  if (!canTurnIntoToc(editor, block)) return;
  editor.chain().focus().insertContentAt({ from: block.pos, to: block.end }, { type: "tocBlock" }).run();
}

const TOC_TURN_INTO: TurnIntoItem[] = [
  {
    id: "tocBlock",
    label: "Table of contents",
    icon: ListTree,
    isActive: (editor) => editor.isActive("tocBlock"),
    canApply: canTurnIntoToc,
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
