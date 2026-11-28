import type { Editor } from "@tiptap/core";
import type { Node as PMNode, Slice } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { editorDirection } from "../../../editor-core/direction";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";
import { evenWidths, normalizeWidths } from "./columnsRepair";

/**
 * Notion-style column drops:
 *
 * - Drag a block to the end edge (or just inside the start edge) of another
 *   block, and a vertical line shows. Dropping there puts the two side by
 *   side in a new columns block.
 * - Next to a block inside a column, the drop adds a column beside that one,
 *   and the row's widths even out.
 * - A column whose last block is dragged away disappears, and a columns block
 *   left with one column is unwrapped.
 *
 * Every drop is one transaction, so one undo puts it back.
 */

export type DropSide = "before" | "after";

export interface SideDropTarget {
  /** A top-level block to wrap in columns, or a column to add a sibling to. */
  kind: "block" | "column";
  /** Position of that block or column. */
  pos: number;
  side: DropSide;
}

/** Added to the editor while a drop would make columns, so the horizontal drop cursor hides. */
export const SIDE_DROP_CLASS = "blockcn-column-drop";

const START_ZONE_PX = 40;
const END_ZONE_RATIO = 0.2;
const END_ZONE_MIN_PX = 48;

interface Limits {
  min: number;
  max: number;
}

/** The dragged blocks, when the drag is a whole-block move (the block handle's kind). */
function draggedRange(view: EditorView): { from: number; to: number; slice: Slice } | null {
  const dragging = view.dragging;
  if (!dragging?.move) return null;
  const { slice } = dragging;
  if (slice.openStart !== 0 || slice.openEnd !== 0 || slice.content.childCount === 0) return null;
  let movable = true;
  slice.content.forEach((node) => {
    if (node.type.name === "columns" || node.type.name === "column" || !node.isBlock) movable = false;
  });
  if (!movable) return null;
  const { from, to } = view.state.selection;
  if (to - from !== slice.content.size) return null;
  return { from, to, slice };
}

/** The top-level block, or the column, under the pointer. */
function hovered(view: EditorView, x: number, y: number): { kind: "block" | "column"; pos: number } | null {
  const found = view.posAtCoords({ left: x, top: y });
  if (!found) return null;
  const { doc } = view.state;
  const anchor = found.inside >= 0 ? found.inside : found.pos;
  const $pos = doc.resolve(anchor);
  // `inside` is the position before a node, so that node is one level below $pos.
  const chain: { node: PMNode; pos: number }[] = [];
  for (let depth = 1; depth <= $pos.depth; depth += 1) chain.push({ node: $pos.node(depth), pos: $pos.before(depth) });
  if (found.inside >= 0) {
    const node = doc.nodeAt(found.inside);
    if (node) chain.push({ node, pos: found.inside });
  }
  const top = chain[0];
  if (!top) return null;
  if (top.node.type.name !== "columns") return { kind: "block", pos: top.pos };
  const column = chain[1];
  return column?.node.type.name === "column" ? { kind: "column", pos: column.pos } : null;
}

/** Which side of `box` the pointer is on, if it is in a side zone. */
function zone(box: DOMRect, x: number, rtl: boolean): DropSide | null {
  if (box.width <= 0) return null;
  const endZone = Math.max(END_ZONE_MIN_PX, box.width * END_ZONE_RATIO);
  const left = x >= box.left && x < box.left + Math.min(START_ZONE_PX, box.width / 4);
  const right = x > box.right - endZone && x <= box.right + 24;
  if (!left && !right) return null;
  // `before` is the inline start: the left in LTR, the right in RTL.
  return left !== rtl ? "before" : "after";
}

/** Where a drop at (x, y) would make or extend columns, or null for an ordinary drop. */
export function sideDropTarget(
  view: EditorView,
  x: number,
  y: number,
  limits: Limits,
  rtl: boolean,
): (SideDropTarget & { box: DOMRect }) | null {
  const source = draggedRange(view);
  if (!source) return null;
  const target = hovered(view, x, y);
  if (!target) return null;
  const dom = view.nodeDOM(target.pos);
  if (!(dom instanceof HTMLElement)) return null;
  const box = dom.getBoundingClientRect();
  const side = zone(box, x, rtl);
  if (!side) return null;
  const next = { ...target, side };
  return sideDropTransaction(view.state, source.from, source.to, next, limits) ? { ...next, box } : null;
}

/** The column at `pos` holds exactly the range from..to. */
function isWholeColumn(doc: PMNode, from: number, to: number): number | null {
  const $from = doc.resolve(from);
  if ($from.parent.type.name !== "column") return null;
  return from === $from.start() && to === $from.end() ? $from.before() : null;
}

/**
 * Puts an empty column at `index` of the columns block at `pos` and spreads
 * the widths evenly. Returns the new column's position.
 */
export function insertEmptyColumn(tr: Transaction, pos: number, columns: PMNode, index: number): number {
  const schema = tr.doc.type.schema;
  const widths = evenWidths(columns.childCount + 1);
  let childPos = pos + 1;
  let at = pos + columns.nodeSize - 1;
  columns.forEach((child, _offset, childIndex) => {
    if (childIndex === index) at = childPos;
    tr.setNodeAttribute(childPos, "width", widths[childIndex < index ? childIndex : childIndex + 1]);
    childPos += child.nodeSize;
  });
  tr.insert(at, schema.nodes.column!.create({ width: widths[index] }, schema.nodes.paragraph!.create()));
  return at;
}

/**
 * Removes the column at `pos` and rescales the others' widths. A columns block
 * left with one column becomes that column's blocks.
 */
export function removeColumn(tr: Transaction, pos: number, limits: Limits) {
  const column = tr.doc.nodeAt(pos);
  if (!column || column.type.name !== "column") return;
  const $pos = tr.doc.resolve(pos);
  const columns = $pos.parent;
  const columnsPos = $pos.before();
  const remaining = columns.childCount - 1;
  if (remaining >= Math.max(2, limits.min)) {
    tr.delete(pos, pos + column.nodeSize);
    // Rescale here, attribute by attribute: the layout repair would replace the whole row and lose the caret.
    const row = tr.doc.nodeAt(columnsPos);
    if (!row) return;
    const fixed = normalizeWidths(Array.from({ length: row.childCount }, (_, index) => row.child(index).attrs.width));
    let childPos = columnsPos + 1;
    row.forEach((child, _offset, index) => {
      if (child.attrs.width !== fixed[index]) tr.setNodeAttribute(childPos, "width", fixed[index]);
      childPos += child.nodeSize;
    });
    return;
  }
  const kept: PMNode[] = [];
  columns.forEach((child, _offset, index) => {
    if (index !== $pos.index()) child.forEach((block) => kept.push(block));
  });
  if (kept.length) tr.replaceWith(columnsPos, columnsPos + columns.nodeSize, kept);
  else tr.delete(columnsPos, columnsPos + columns.nodeSize);
}

/**
 * The drop as one transaction: the dragged range from..to lands beside the
 * target. Null when the drop can't make columns (nesting, the column limit,
 * or a drop onto the dragged blocks themselves).
 */
export function sideDropTransaction(
  state: EditorState,
  from: number,
  to: number,
  target: SideDropTarget,
  limits: Limits,
): Transaction | null {
  const { doc, schema } = state;
  const columnType = schema.nodes.column;
  const columnsType = schema.nodes.columns;
  if (!columnType || !columnsType) return null;
  const node = doc.nodeAt(target.pos);
  if (!node) return null;
  // Fresh copies: the block handle only moves when the hovered node is a new object,
  // so reused nodes would leave it hidden over the dropped blocks.
  const blocks: PMNode[] = [];
  doc.slice(from, to).content.forEach((block) => blocks.push(block.copy(block.content)));
  if (blocks.length === 0 || blocks.some((block) => block.type === columnType || block.type === columnsType)) return null;
  const end = target.pos + node.nodeSize;

  const tr = state.tr;
  const sourceColumn = isWholeColumn(doc, from, to);
  let inserted: number;

  if (target.kind === "block") {
    if (node.type === columnsType || node.type === columnType) return null;
    // Onto the dragged blocks, or a block that contains them: nothing to do.
    if (from < end && to > target.pos) return null;
    const columns = columnsType.createAndFill(null, [
      columnType.create({ width: 50 }, target.side === "before" ? blocks : [node.copy(node.content)]),
      columnType.create({ width: 50 }, target.side === "before" ? [node.copy(node.content)] : blocks),
    ]);
    if (!columns) return null;
    tr.replaceWith(target.pos, end, columns);
    // The dragged blocks' column starts one inside the columns block.
    inserted = target.side === "before" ? target.pos + 1 : target.pos + 1 + columns.child(0).nodeSize;
  } else {
    if (node.type !== columnType) return null;
    const $column = doc.resolve(target.pos);
    const columns = $column.parent;
    // Moving a whole column within the same row keeps the count.
    const sameRow = sourceColumn != null && doc.resolve(sourceColumn).before() === $column.before();
    if (columns.childCount + (sameRow ? 0 : 1) > limits.max) return null;
    // A whole column dropped beside itself stays where it is.
    if (sourceColumn === target.pos) return null;
    // A new column evens the row out, as in Notion. A column moved within its row keeps its width.
    const moved = sameRow ? doc.nodeAt(sourceColumn!) : null;
    const even = evenWidths(columns.childCount + 1);
    const added = columnType.create({ width: moved ? moved.attrs.width : even[even.length - 1] }, blocks);
    if (!columnType.validContent(added.content)) return null;
    if (!moved) {
      let childPos = $column.before() + 1;
      columns.forEach((child, _offset, index) => {
        tr.setNodeAttribute(childPos, "width", even[index]);
        childPos += child.nodeSize;
      });
    }
    const at = target.side === "before" ? target.pos : end;
    tr.insert(at, added);
    inserted = at;
  }

  // Then take the dragged blocks out of their old place.
  const inserting = tr.steps.length;
  const mapFrom = tr.mapping.map(from, 1);
  const mapTo = tr.mapping.map(to, -1);
  const emptied = sourceColumn != null ? tr.mapping.map(sourceColumn, 1) : null;
  const before = tr.doc.content.size;
  if (emptied != null && tr.doc.nodeAt(emptied)?.type === columnType) removeColumn(tr, emptied, limits);
  else tr.delete(mapFrom, mapTo);
  if (tr.doc.content.size === before) return null;
  const caret = tr.mapping.slice(inserting).map(inserted, 1);
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(caret + 2, tr.doc.content.size))));
  return tr.scrollIntoView();
}

/** A column that a drop has just emptied: its one block is an empty paragraph. */
function isEmptiedColumn(node: PMNode | null | undefined): boolean {
  if (!node || node.type.name !== "column" || node.childCount !== 1) return false;
  const only = node.firstChild!;
  return only.isTextblock && only.content.size === 0;
}

const columnsDropKey = new PluginKey("blockcnColumnsDrop");

/** The drop indicator, the side drop, and the cleanup of a column emptied by an ordinary drop. */
export function columnsDropPlugin(editor: Editor, limits: () => Limits): Plugin {
  let indicator: HTMLDivElement | null = null;
  /** The column the dragged blocks fill, while a drag is under way. */
  let pendingColumn: number | null = null;

  const hide = (view: EditorView) => {
    indicator?.remove();
    indicator = null;
    view.dom.classList.remove(SIDE_DROP_CLASS);
  };

  const show = (view: EditorView, box: DOMRect, side: DropSide, rtl: boolean) => {
    if (!indicator) {
      indicator = document.createElement("div");
      indicator.className = "columns-drop-indicator";
      indicator.setAttribute("aria-hidden", "true");
      document.body.appendChild(indicator);
    }
    const onLeft = (side === "before") !== rtl;
    indicator.style.top = `${box.top}px`;
    indicator.style.height = `${box.height}px`;
    indicator.style.left = `${(onLeft ? box.left : box.right) - 2}px`;
    view.dom.classList.add(SIDE_DROP_CLASS);
  };

  const enabled = (view: EditorView) => view.editable && !isEditorLocked(view.state);

  return new Plugin({
    key: columnsDropKey,
    props: {
      handleDOMEvents: {
        dragover(view, event) {
          if (!enabled(view)) return false;
          const rtl = editorDirection(editor) === "rtl";
          const found = sideDropTarget(view, event.clientX, event.clientY, limits(), rtl);
          if (found) show(view, found.box, found.side, rtl);
          else hide(view);
          return false;
        },
        dragleave(view, event) {
          const related = event.relatedTarget;
          if (!(related instanceof Node) || !view.dom.contains(related)) hide(view);
          return false;
        },
        dragend(view) {
          hide(view);
          pendingColumn = null;
          return false;
        },
      },
      handleDrop(view, event, _slice, moved) {
        hide(view);
        if (!moved || !enabled(view)) return false;
        const source = draggedRange(view);
        if (!source) return false;
        const rtl = editorDirection(editor) === "rtl";
        const found = sideDropTarget(view, event.clientX, event.clientY, limits(), rtl);
        if (found) {
          const tr = sideDropTransaction(view.state, source.from, source.to, found, limits());
          if (tr) {
            event.preventDefault();
            view.dispatch(tr.setMeta("uiEvent", "drop"));
            view.focus();
            return true;
          }
        }
        // An ordinary drop: if it takes a column's last blocks, remove that column afterwards.
        pendingColumn = isWholeColumn(view.state.doc, source.from, source.to);
        return false;
      },
    },
    appendTransaction(transactions, _oldState, newState) {
      if (pendingColumn == null) return null;
      const drop = transactions.find((tr) => tr.getMeta("uiEvent") === "drop" && tr.docChanged);
      if (!drop) return null;
      let pos = pendingColumn;
      pendingColumn = null;
      for (const tr of transactions) pos = tr.mapping.map(pos, 1);
      if (!isEmptiedColumn(newState.doc.nodeAt(pos))) return null;
      const tr = newState.tr;
      removeColumn(tr, pos, limits());
      return tr.docChanged ? tr : null;
    },
    view() {
      return {
        destroy() {
          indicator?.remove();
          indicator = null;
        },
      };
    },
  });
}

/** Backspace in the empty, only block of a column removes the column, as in Notion. */
export function removeEmptyColumnOnBackspace(editor: Editor, limits: Limits): boolean {
  const { state, view } = editor;
  const { selection } = state;
  if (!selection.empty || !editor.isEditable || isEditorLocked(state)) return false;
  const { $from } = selection;
  if ($from.depth < 2 || $from.parentOffset !== 0) return false;
  const column = $from.node(-1);
  if (column.type.name !== "column" || !isEmptiedColumn(column)) return false;
  const columnPos = $from.before(-1);
  const $column = state.doc.resolve(columnPos);
  const index = $column.index();
  const tr = state.tr;
  removeColumn(tr, columnPos, limits);
  // The caret goes to the end of the previous column, or the start of the next.
  const target = index > 0 ? tr.mapping.map(columnPos, -1) - 1 : tr.mapping.map(columnPos, 1) + 1;
  const bounded = Math.max(0, Math.min(target, tr.doc.content.size));
  tr.setSelection(TextSelection.near(tr.doc.resolve(bounded), index > 0 ? -1 : 1));
  view.dispatch(tr.scrollIntoView());
  return true;
}
