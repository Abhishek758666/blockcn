import "./columnsSerialize";
import { useRef, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useMessages } from "../../../editor-core/i18n/context";
import { Node, combineTransactionSteps, getChangedRanges, mergeAttributes } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import type { Node as PMNode, ResolvedPos } from "@tiptap/pm/model";
import { Plugin, PluginKey, type Transaction } from "@tiptap/pm/state";
import { AttrStep } from "@tiptap/pm/transform";
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditorState,
  type NodeViewProps,
} from "@tiptap/react";
import { Columns2 } from "lucide-react";
import type { TurnIntoItem, TopLevelBlock } from "../../../editor-core/commands/blockCommands";
import { allowWhileLocked, isEditorLocked } from "../../../editor-core/lock/EditorLock";
import { useDirection } from "../../../editor-core/direction";
import {
  SLASH_CATEGORY_ADVANCED,
  SLASH_CATEGORY_ORDER,
  type SlashCategory,
} from "../../../editor-core/slash/items";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    columns: {
      insertColumns: (count?: number) => ReturnType;
    };
  }
}

export const MIN_COLUMNS = 2;
export const MAX_COLUMNS = 4;
/** Narrowest a column can be dragged, in percent. */
const MIN_WIDTH = 12;
/** Arrow-key resize step, in percent. */
const KEY_STEP = 5;

/** `count` integer widths that sum to 100, larger ones first: 3 → [34, 33, 33]. */
export function evenWidths(count: number): number[] {
  const base = Math.floor(100 / count);
  const extra = 100 - base * count;
  return Array.from({ length: count }, (_, index) => base + (index < extra ? 1 : 0));
}

/** Scales `widths` to integers summing to 100, keeping their proportions. */
function normalizeWidths(widths: unknown[]): number[] {
  const valid = widths.map((width) => (typeof width === "number" && width > 0 ? width : 0));
  const sum = valid.reduce((a, b) => a + b, 0);
  if (valid.some((width) => width === 0) || sum <= 0) return evenWidths(widths.length);
  const scaled = valid.map((width) => Math.max(1, Math.round((width / sum) * 100)));
  scaled[0] += 100 - scaled.reduce((a, b) => a + b, 0);
  return scaled;
}

/** Whether `$pos` is inside a column. Columns don't nest. */
function insideColumn($pos: ResolvedPos): boolean {
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    if ($pos.node(depth).type.name === "column") return true;
  }
  return false;
}

interface RepairAwarenessState {
  blockcnRepair?: { eligible?: boolean };
}

interface AwarenessLike {
  getStates(): Map<number, RepairAwarenessState>;
  setLocalStateField?(field: string, value: unknown): void;
  on?(event: string, callback: () => void): void;
  off?(event: string, callback: () => void): void;
}

interface CollaborationLike {
  name: string;
  options: {
    document?: { clientID?: number } | null;
    fragment?: { doc?: { clientID?: number } | null } | null;
    provider?: { awareness?: AwarenessLike | null } | null;
  };
}

function collaborationExtension(editor: Editor): CollaborationLike | undefined {
  return editor.extensionManager.extensions.find((extension) => extension.name === "collaboration") as
    | CollaborationLike
    | undefined;
}

function repairAwareness(editor: Editor): AwarenessLike | null | undefined {
  const find = (name: string) =>
    editor.extensionManager.extensions.find((extension) => extension.name === name) as CollaborationLike | undefined;
  return find("collaborationCaret")?.options.provider?.awareness ?? find("collaboration")?.options.provider?.awareness;
}

/** Editable and not locked: the only clients that may repair a shared layout. */
function repairEligible(editor: Editor): boolean {
  return editor.isEditable && !isEditorLocked(editor.state);
}

function yjsClientId(collab: CollaborationLike): number | null {
  const doc = collab.options.document ?? collab.options.fragment?.doc;
  return typeof doc?.clientID === "number" ? doc.clientID : null;
}

let warnedMissingDoc = false;

/**
 * Whether this client repairs layouts that arrived from collaborators.
 * The leader is the lowest clientID among awareness states with
 * `blockcnRepair.eligible === true`. A read-only or locked client never
 * leads and never repairs. The Y.Doc comes from `document`, or from
 * `fragment.doc` when collaboration was configured with a fragment only.
 * If neither resolves, this client repairs locally and warns once.
 */
export function isLayoutRepairLeader(editor: Editor): boolean {
  if (!repairEligible(editor)) return false;
  const collab = collaborationExtension(editor);
  if (!collab) return false;
  const own = yjsClientId(collab);
  if (own == null) {
    if (!warnedMissingDoc) {
      warnedMissingDoc = true;
      console.warn(
        "blockcn: column layout repair could not resolve a Y.Doc clientID from document or fragment; repairing locally.",
      );
    }
    return true;
  }
  const awareness = repairAwareness(editor);
  if (!awareness) return false;
  const ids = [...awareness.getStates()]
    .filter(([, state]) => state?.blockcnRepair?.eligible === true)
    .map(([id]) => id);
  if (!ids.includes(own)) ids.push(own);
  return Math.min(...ids) === own;
}

const Y_SYNC_META = "y-sync$";

function columnNodes(editor: Editor, count: number) {
  const paragraph = editor.schema.nodes.paragraph.create();
  return evenWidths(count).map((width) => editor.schema.nodes.column.create({ width }, paragraph));
}

function columnsNodeAt(editor: Editor, pos: number): PMNode | null {
  const node = editor.state.doc.nodeAt(pos);
  return node?.type.name === "columns" ? node : null;
}

/**
 * Appends an empty column and spreads the widths evenly, in one transaction
 * (one undo step). Returns false at MAX_COLUMNS.
 */
export function addColumn(editor: Editor, pos: number): boolean {
  const columns = columnsNodeAt(editor, pos);
  if (!columns || columns.childCount >= MAX_COLUMNS) return false;
  const widths = evenWidths(columns.childCount + 1);
  const tr = editor.state.tr;
  let childPos = pos + 1;
  columns.forEach((child, _offset, index) => {
    tr.setNodeAttribute(childPos, "width", widths[index]);
    childPos += child.nodeSize;
  });
  const column = editor.schema.nodes.column.create({ width: widths[widths.length - 1] }, editor.schema.nodes.paragraph.create());
  tr.insert(pos + columns.nodeSize - 1, column);
  editor.view.dispatch(tr);
  return true;
}

/** Removes the last column and spreads the widths evenly, in one transaction. Returns false at MIN_COLUMNS. */
export function removeLastColumn(editor: Editor, pos: number): boolean {
  const columns = columnsNodeAt(editor, pos);
  const last = columns?.lastChild;
  if (!columns || !last || columns.childCount <= MIN_COLUMNS) return false;
  const widths = evenWidths(columns.childCount - 1);
  const from = pos + columns.nodeSize - 1 - last.nodeSize;
  const tr = editor.state.tr.delete(from, from + last.nodeSize);
  let childPos = pos + 1;
  for (let index = 0; index < widths.length; index += 1) {
    tr.setNodeAttribute(childPos, "width", widths[index]);
    childPos += columns.child(index).nodeSize;
  }
  editor.view.dispatch(tr);
  return true;
}

/** Editable and not locked: the only state in which the column chrome shows. */
function useCanEdit(editor: Editor): boolean {
  return useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable && !isEditorLocked(current),
  });
}

/** Columns share the row in proportion to their widths (gaps excluded). */
const columnFlex = (width: number) => `${width} 1 0%`;

interface DragState {
  startX: number;
  startLeft: number;
  total: number;
  widthPx: number;
  leftPos: number;
  rightPos: number;
  leftEl: HTMLElement;
  rightEl: HTMLElement;
  current: number;
}

function ColumnView({ node, editor, getPos }: NodeViewProps) {
  const width = typeof node.attrs.width === "number" ? node.attrs.width : 50;
  const canEdit = useCanEdit(editor);
  const messages = useMessages(editor).columns;
  // In RTL the first column is on the right, so moving the divider left widens it.
  const sign = useDirection(editor) === "rtl" ? -1 : 1;
  const drag = useRef<DragState | null>(null);

  /** The column to the right of this one, with both positions, or null for the last column. */
  const pair = () => {
    const pos = getPos();
    if (pos == null) return null;
    const $pos = editor.state.doc.resolve(pos);
    const index = $pos.index();
    if (index >= $pos.parent.childCount - 1) return null;
    const left = $pos.parent.child(index);
    const right = $pos.parent.child(index + 1);
    const startLeft = Number(left.attrs.width) || 50;
    const total = startLeft + (Number(right.attrs.width) || 50);
    return { leftPos: pos, rightPos: pos + left.nodeSize, startLeft, total };
  };

  /** One transaction for the whole resize: one undo step, one collaboration update. */
  const commit = (leftPos: number, rightPos: number, nextLeft: number, total: number) => {
    const left = Math.round(nextLeft);
    if (editor.state.doc.nodeAt(leftPos)?.attrs.width === left) return;
    editor.view.dispatch(
      editor.state.tr.setNodeAttribute(leftPos, "width", left).setNodeAttribute(rightPos, "width", total - left),
    );
  };

  const clamp = (value: number, total: number) => Math.min(total - MIN_WIDTH, Math.max(MIN_WIDTH, value));

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const columns = pair();
    // The flex items are the node views' outer elements (see columnFlex).
    const leftEl = event.currentTarget.closest<HTMLElement>(".node-column");
    const rightEl = leftEl?.nextElementSibling as HTMLElement | null;
    if (!columns || !leftEl || !rightEl) return;
    event.preventDefault();
    drag.current = {
      ...columns,
      startX: event.clientX,
      widthPx: leftEl.parentElement?.getBoundingClientRect().width || 1,
      leftEl,
      rightEl,
      current: columns.startLeft,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  // While dragging only the DOM changes; the document is written once on release.
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = drag.current;
    if (!state) return;
    const delta = (sign * (event.clientX - state.startX) / state.widthPx) * 100;
    state.current = clamp(state.startLeft + delta, state.total);
    state.leftEl.style.flex = columnFlex(state.current);
    state.rightEl.style.flex = columnFlex(state.total - state.current);
  };

  const endDrag = (apply: boolean) => {
    const state = drag.current;
    drag.current = null;
    if (!state) return;
    // Positions (and the pair's total) may have changed since pointerdown: resolve them again.
    const now = apply ? pair() : null;
    if (now) commit(now.leftPos, now.rightPos, clamp((state.current / state.total) * now.total, now.total), now.total);
    else {
      state.leftEl.style.flex = columnFlex(state.startLeft);
      state.rightEl.style.flex = columnFlex(state.total - state.startLeft);
    }
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const step = sign * (event.key === "ArrowRight" ? KEY_STEP : event.key === "ArrowLeft" ? -KEY_STEP : 0);
    if (!step) return;
    const columns = pair();
    if (!columns) return;
    event.preventDefault();
    commit(columns.leftPos, columns.rightPos, clamp(columns.startLeft + step, columns.total), columns.total);
  };

  return (
    <NodeViewWrapper className="column" data-column="">
      <NodeViewContent />
      {canEdit ? (
        <button
          type="button"
          className="column-resize"
          contentEditable={false}
          role="separator"
          aria-orientation="vertical"
          aria-label={messages.resize}
          aria-valuenow={width}
          aria-valuemin={MIN_WIDTH}
          aria-valuemax={100 - MIN_WIDTH}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => endDrag(true)}
          onPointerCancel={() => endDrag(false)}
          onKeyDown={onKeyDown}
        />
      ) : null}
    </NodeViewWrapper>
  );
}

function ColumnsView({ editor, getPos, node }: NodeViewProps) {
  const count = node.childCount;
  const canEdit = useCanEdit(editor);
  const messages = useMessages(editor).columns;
  const at = () => getPos() ?? -1;

  return (
    <NodeViewWrapper className="columns" data-columns={count}>
      {canEdit ? (
        <div className="columns-toolbar" contentEditable={false}>
          <button type="button" onClick={() => addColumn(editor, at())} disabled={count >= MAX_COLUMNS}>
            {messages.add}
          </button>
          <button type="button" onClick={() => removeLastColumn(editor, at())} disabled={count <= MIN_COLUMNS}>
            {messages.remove}
          </button>
        </div>
      ) : null}
      <NodeViewContent className="columns-content" />
    </NodeViewWrapper>
  );
}

const Column = Node.create({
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
    // The outer element is the flex item, so the width goes there.
    return ReactNodeViewRenderer(ColumnView, {
      attrs: ({ node }) => ({ style: `flex: ${columnFlex(typeof node.attrs.width === "number" ? node.attrs.width : 50)}` }),
    });
  },
});

const columnsLayoutKey = new PluginKey("blockcnColumnsLayout");

/**
 * Fixes layouts the schema alone can't keep valid when content arrives from
 * outside (setContent, JSON import, older documents): a lone column is
 * unwrapped, columns past the fourth are folded into the fourth, and widths
 * are rescaled to sum to 100. Returns whether it changed anything.
 */
function normalizeColumns(tr: Transaction, from: number, to: number): boolean {
  const fixes: { pos: number; node: PMNode }[] = [];
  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name !== "columns") return true;
    fixes.push({ pos, node });
    return true;
  });
  let changed = false;
  // Last first, so earlier positions stay valid.
  for (const { pos, node } of fixes.reverse()) {
    const { schema } = tr.doc.type;
    if (node.childCount === 0) {
      tr.delete(pos, pos + node.nodeSize);
      changed = true;
      continue;
    }
    if (node.childCount === 1) {
      tr.replaceWith(pos, pos + node.nodeSize, node.child(0).content);
      changed = true;
      continue;
    }
    let children: PMNode[] = [];
    node.forEach((child) => children.push(child));
    if (children.length > MAX_COLUMNS) {
      const kept = children.slice(0, MAX_COLUMNS - 1);
      const rest = children.slice(MAX_COLUMNS - 1);
      const merged = rest.reduce<PMNode[]>((acc, child) => {
        child.forEach((block) => acc.push(block));
        return acc;
      }, []);
      children = [...kept, schema.nodes.column.create(rest[0].attrs, merged)];
    }
    const widths = children.map((child) => child.attrs.width);
    const fixed = normalizeWidths(widths);
    const widthsChanged = fixed.some((width, index) => width !== widths[index]);
    if (children.length === node.childCount && !widthsChanged) continue;
    const next = node.type.create(
      node.attrs,
      children.map((child, index) => child.type.create({ ...child.attrs, width: fixed[index] }, child.content, child.marks)),
    );
    tr.replaceWith(pos, pos + node.nodeSize, next);
    changed = true;
  }
  return changed;
}

const Columns = Node.create({
  name: "columns",
  group: "block",
  // 2-4 columns. Loaded content outside that range is repaired by normalizeColumns.
  content: "column{2,4}",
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
        ({ editor, commands, state }) => {
          if (insideColumn(state.selection.$from)) return false;
          const next = Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, count));
          return commands.insertContent(editor.schema.nodes.columns.create({}, columnNodes(editor, next)).toJSON());
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ColumnsView);
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    let repairScheduled = false;
    /** Repairs the whole document in its own transaction, so y-sync writes it to the shared doc. */
    const scheduleRepair = () => {
      if (repairScheduled || !repairEligible(editor)) return;
      repairScheduled = true;
      setTimeout(() => {
        repairScheduled = false;
        if (editor.isDestroyed || !repairEligible(editor)) return;
        const tr = editor.state.tr;
        if (normalizeColumns(tr, 0, tr.doc.content.size)) {
          editor.view.dispatch(allowWhileLocked(tr).setMeta("addToHistory", false));
        }
      });
    };
    const awareness = repairAwareness(editor);
    let published: boolean | null = null;
    const publish = () => {
      if (!awareness?.setLocalStateField) return;
      const eligible = repairEligible(editor);
      if (published === eligible) return;
      published = eligible;
      awareness.setLocalStateField("blockcnRepair", { eligible });
    };
    const onAwareness = () => {
      if (!editor.isDestroyed && isLayoutRepairLeader(editor)) scheduleRepair();
    };
    awareness?.on?.("change", onAwareness);
    publish();
    editor.on("transaction", publish);
    editor.on("update", publish);
    return [
      new Plugin({
        key: columnsLayoutKey,
        view() {
          return {
            destroy() {
              editor.off("transaction", publish);
              editor.off("update", publish);
              awareness?.off?.("change", onAwareness);
            },
          };
        },
        appendTransaction(transactions, oldState, newState) {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          // Read-only and locked clients wait for an eligible peer. Their local repair would
          // never reach the server, and every other client would then refuse to fix the doc.
          if (!repairEligible(editor)) return null;
          // Changes applied from Yjs (collaborators, or this client's Yjs undo) run inside y-sync, which
          // wouldn't write an appended repair back to the shared doc. Repair afterwards instead: for
          // collaborators' changes only on one client, so it isn't made (and synced) by everyone.
          const synced = transactions
            .map((tr) => tr.getMeta(Y_SYNC_META) as { isUndoRedoOperation?: boolean } | undefined)
            .filter(Boolean);
          if (synced.length) {
            if (synced.some((meta) => meta?.isUndoRedoOperation) || isLayoutRepairLeader(editor)) scheduleRepair();
            return null;
          }
          const tr = newState.tr;
          let changed = false;
          const transform = combineTransactionSteps(oldState.doc, [...transactions]);
          // Attribute steps (setNodeAttribute) have empty step maps, so they show up in no changed range.
          if (transform.steps.some((step) => step instanceof AttrStep)) {
            return normalizeColumns(tr, 0, tr.doc.content.size) ? allowWhileLocked(tr) : null;
          }
          for (const { newRange } of getChangedRanges(transform)) {
            const from = Math.max(0, newRange.from - 1);
            const to = Math.min(tr.doc.content.size, newRange.to + 1);
            if (normalizeColumns(tr, from, Math.min(to, tr.doc.content.size))) changed = true;
          }
          return changed ? allowWhileLocked(tr) : null;
        },
      }),
    ];
  },

  onCreate() {
    this.editor.commands.registerTurnInto?.(COLUMNS_TURN_INTO);
    if (!repairEligible(this.editor)) return;
    const tr = this.editor.state.tr;
    if (normalizeColumns(tr, 0, tr.doc.content.size)) {
      this.editor.view.dispatch(allowWhileLocked(tr).setMeta("addToHistory", false));
    }
  },
});

export const columnsExtensions = [Columns, Column];

/** Columns never nest: a columns block can't be wrapped in columns again. */
const canWrapInColumns = (_editor: Editor, block: TopLevelBlock) => block.node.type.name !== "columns";

function wrapInColumns(editor: Editor, block: TopLevelBlock) {
  if (!canWrapInColumns(editor, block)) return;
  const [left, right] = evenWidths(2);
  const json = {
    type: "columns",
    content: [
      { type: "column", attrs: { width: left }, content: [block.node.toJSON()] },
      { type: "column", attrs: { width: right }, content: [{ type: "paragraph" }] },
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
    canApply: canWrapInColumns,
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
      // Columns don't nest.
      isAvailable: (editor) => !insideColumn(editor.state.selection.$from),
      command: (editor, range) => {
        editor.chain().focus().deleteRange(range).insertColumns(2).run();
      },
    },
  ],
};
