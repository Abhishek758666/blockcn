import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type Transaction } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";
import { evenWidths, normalizeWidths } from "./columnsRepair";

interface Limits {
  min: number;
  max: number;
}

/** The dragged blocks, when the drag is a whole-block move (the block handle's kind). */
function draggedRange(view: EditorView): { from: number; to: number } | null {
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
  return { from, to };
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

/** A column that a drop has just emptied: its one block is an empty paragraph. */
function isEmptiedColumn(node: PMNode | null | undefined): boolean {
  if (!node || node.type.name !== "column" || node.childCount !== 1) return false;
  const only = node.firstChild!;
  return only.isTextblock && only.content.size === 0;
}

const columnsDropKey = new PluginKey("blockcnColumnsDrop");

export function columnsDropPlugin(limits: () => Limits): Plugin {
  /** The column the dragged blocks fill, while a drag is under way. */
  let pendingColumn: number | null = null;

  const enabled = (view: EditorView) => view.editable && !isEditorLocked(view.state);

  return new Plugin({
    key: columnsDropKey,
    props: {
      handleDOMEvents: {
        dragend() {
          pendingColumn = null;
          return false;
        },
      },
      handleDrop(view, _event, _slice, moved) {
        if (!moved || !enabled(view)) return false;
        const source = draggedRange(view);
        if (!source) return false;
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
