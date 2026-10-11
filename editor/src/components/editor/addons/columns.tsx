import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { Columns2 } from "lucide-react";
import type { TurnIntoItem, TopLevelBlock } from "@/editor-core/commands/blockCommands";
import {
  SLASH_CATEGORY_ADVANCED,
  SLASH_CATEGORY_ORDER,
  type SlashCategory,
} from "@/editor-core/slash/items";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    columns: {
      insertColumns: (count?: number) => ReturnType;
    };
  }
}

function columnNodes(editor: Editor, count: number) {
  const width = Math.round(100 / count);
  const paragraph = editor.schema.nodes.paragraph.create();
  return Array.from({ length: count }, () => editor.schema.nodes.column.create({ width }, paragraph));
}

function redistribute(editor: Editor, pos: number, nextCount: number) {
  const columns = editor.state.doc.nodeAt(pos);
  if (!columns) return;
  const width = Math.round(100 / nextCount);
  let tr = editor.state.tr;
  let childPos = pos + 1;
  for (let index = 0; index < columns.childCount; index += 1) {
    const child = columns.child(index);
    tr = tr.setNodeMarkup(childPos, undefined, { ...child.attrs, width });
    childPos += child.nodeSize;
  }
  editor.view.dispatch(tr);
}

function ColumnView({ node, editor, getPos }: NodeViewProps) {
  const width = typeof node.attrs.width === "number" ? node.attrs.width : 50;
  const drag = useRef<{
    startX: number;
    startLeft: number;
    startRight: number;
    leftPos: number;
    rightPos: number;
    total: number;
    widthPx: number;
  } | null>(null);

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const pos = getPos();
    if (pos == null) return;
    const $pos = editor.state.doc.resolve(pos);
    const parent = $pos.parent;
    const index = $pos.index();
    if (index >= parent.childCount - 1) return;
    const left = parent.child(index);
    const right = parent.child(index + 1);
    const container = event.currentTarget.closest(".columns");
    drag.current = {
      startX: event.clientX,
      startLeft: Number(left.attrs.width) || 50,
      startRight: Number(right.attrs.width) || 50,
      leftPos: pos,
      rightPos: pos + left.nodeSize,
      total: (Number(left.attrs.width) || 50) + (Number(right.attrs.width) || 50),
      widthPx: container?.getBoundingClientRect().width || 1,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = drag.current;
    if (!state) return;
    const delta = ((event.clientX - state.startX) / state.widthPx) * 100;
    const nextLeft = Math.min(state.total - 12, Math.max(12, state.startLeft + delta));
    const nextRight = state.total - nextLeft;
    const left = editor.state.doc.nodeAt(state.leftPos);
    const right = editor.state.doc.nodeAt(state.rightPos);
    if (!left || !right) return;
    editor.view.dispatch(
      editor.state.tr
        .setNodeMarkup(state.leftPos, undefined, { ...left.attrs, width: Math.round(nextLeft) })
        .setNodeMarkup(state.rightPos, undefined, { ...right.attrs, width: Math.round(nextRight) }),
    );
  };

  return (
    <NodeViewWrapper className="column" data-column="" style={{ flexBasis: `${width}%` }}>
      <NodeViewContent />
      <button
        type="button"
        className="column-resize"
        contentEditable={false}
        aria-label="Resize column"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => {
          drag.current = null;
        }}
      />
    </NodeViewWrapper>
  );
}

function ColumnsView({ editor, getPos, node }: NodeViewProps) {
  const count = node.childCount;

  const addColumn = () => {
    const pos = getPos();
    if (pos == null || count >= 4) return;
    const columns = editor.state.doc.nodeAt(pos);
    if (!columns) return;
    const width = Math.round(100 / (columns.childCount + 1));
    redistribute(editor, pos, columns.childCount + 1);
    const latest = editor.state.doc.nodeAt(pos);
    if (!latest) return;
    const paragraph = editor.schema.nodes.paragraph.create();
    const column = editor.schema.nodes.column.create({ width }, paragraph);
    editor.view.dispatch(editor.state.tr.insert(pos + latest.nodeSize - 1, column));
  };

  const removeLast = () => {
    const pos = getPos();
    if (pos == null || count <= 2) return;
    const columns = editor.state.doc.nodeAt(pos);
    if (!columns) return;
    const last = columns.lastChild;
    if (!last) return;
    const from = pos + columns.nodeSize - 1 - last.nodeSize;
    editor.view.dispatch(editor.state.tr.delete(from, from + last.nodeSize));
    redistribute(editor, pos, columns.childCount - 1);
  };

  return (
    <NodeViewWrapper className="columns" data-columns={count}>
      <div className="columns-toolbar" contentEditable={false}>
        <button type="button" onClick={addColumn} disabled={count >= 4}>
          Add column
        </button>
        <button type="button" onClick={removeLast} disabled={count <= 2}>
          Remove column
        </button>
      </div>
      <NodeViewContent className="columns-content" />
    </NodeViewWrapper>
  );
}

export const Column = Node.create({
  name: "column",
  content: "block+",
  isolating: true,

  addAttributes() {
    return {
      width: { default: 50 },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-column]" }];
  },

  renderHTML({ HTMLAttributes }) {
    const width = HTMLAttributes.width ?? 50;
    return ["div", mergeAttributes(HTMLAttributes, { "data-column": "", style: `flex-basis:${width}%` }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ColumnView);
  },
});

export const Columns = Node.create({
  name: "columns",
  group: "block",
  content: "column+",
  defining: true,

  parseHTML() {
    return [{ tag: "div[data-columns]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-columns": "" }), 0];
  },

  renderMarkdown(node, helpers) {
    const cells = (node.content ?? [])
      .map((column) => `<td>${helpers.renderChildren(column.content ?? [], "\n\n")}</td>`)
      .join("");
    return `<table><tr>${cells}</tr></table>`;
  },

  addCommands() {
    return {
      insertColumns:
        (count = 2) =>
        ({ editor, commands }) => {
          const next = Math.min(4, Math.max(2, count));
          return commands.insertContent(editor.schema.nodes.columns.create({}, columnNodes(editor, next)).toJSON());
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ColumnsView);
  },

  onCreate() {
    this.editor.commands.registerTurnInto?.(COLUMNS_TURN_INTO);
  },
});

export const columnsExtensions = [Columns, Column];

function wrapInColumns(editor: Editor, block: TopLevelBlock) {
  const width = 50;
  const json = {
    type: "columns",
    content: [
      { type: "column", attrs: { width }, content: [block.node.toJSON()] },
      { type: "column", attrs: { width }, content: [{ type: "paragraph" }] },
    ],
  };
  editor.chain().focus().insertContentAt({ from: block.pos, to: block.end }, json).run();
}

export const COLUMNS_TURN_INTO: TurnIntoItem[] = [
  {
    id: "columns",
    label: "Columns",
    icon: Columns2,
    isActive: (editor) => {
      const { $from } = editor.state.selection;
      return $from.depth >= 1 && $from.node(1).type.name === "columns";
    },
    apply: wrapInColumns,
  },
];

export const COLUMNS_SLASH_CATEGORY: SlashCategory = {
  id: SLASH_CATEGORY_ADVANCED,
  title: "Advanced",
  order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED],
  items: [
    {
      id: "columns",
      type: "columns",
      label: "Columns",
      description: "Two to four resizable columns",
      keywords: ["columns", "layout", "advanced"],
      icon: Columns2,
      category: SLASH_CATEGORY_ADVANCED,
      command: (editor, range) => {
        editor.chain().focus().deleteRange(range).insertColumns(2).run();
      },
    },
  ],
};
