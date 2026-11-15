import type { Node as PMNode } from "@tiptap/pm/model";
import { TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { addColumn, addRow, cellAround, TableMap } from "@tiptap/pm/tables";

export interface TableLocation {
  table: PMNode;
  pos: number;
  col: number;
  row: number;
}

/** The table around the selection, or null when the caret is outside one. */
export function tableAround(state: EditorState): TableLocation | null {
  const $cell = cellAround(state.selection.$anchor);
  if (!$cell || $cell.node(-1).type.name !== "table") return null;
  const table = $cell.node(-1);
  const map = TableMap.get(table);
  const cell = map.findCell($cell.pos - $cell.start(-1));
  return { table, pos: $cell.before(-1), col: cell.left, row: cell.top };
}

function rowsOf(table: PMNode): PMNode[] {
  const rows: PMNode[] = [];
  table.forEach((row) => rows.push(row));
  return rows;
}

function cellsOf(row: PMNode): PMNode[] {
  const cells: PMNode[] = [];
  row.forEach((cell) => cells.push(cell));
  return cells;
}

/** A rectangular table with no merged cells. Reorder and sort refuse anything else. */
export function isPlainTable(table: PMNode): boolean {
  const width = table.firstChild?.childCount ?? 0;
  if (width === 0) return false;
  let plain = true;
  table.forEach((row) => {
    if (row.childCount !== width) plain = false;
    row.forEach((cell) => {
      if ((cell.attrs.colspan ?? 1) !== 1 || (cell.attrs.rowspan ?? 1) !== 1) plain = false;
    });
  });
  return plain;
}

/** Rows whose every cell is a header. A header column does not count: only its first cell is a header. */
function headerRows(table: PMNode): number {
  let count = 0;
  for (let index = 0; index < table.childCount; index += 1) {
    const cells = cellsOf(table.child(index));
    if (cells.length === 0 || cells.some((cell) => cell.type.name !== "tableHeader")) break;
    count += 1;
  }
  return count;
}

/** A text position inside the cell, in the document that contains `table` at `tablePos`. */
function textPosInCell(table: PMNode, tablePos: number, row: number, col: number): number {
  let pos = tablePos + 1;
  const rowIndex = Math.min(row, table.childCount - 1);
  for (let index = 0; index < rowIndex; index += 1) pos += table.child(index).nodeSize;
  pos += 1;
  const rowNode = table.child(rowIndex);
  const colIndex = Math.min(col, rowNode.childCount - 1);
  for (let index = 0; index < colIndex; index += 1) pos += rowNode.child(index).nodeSize;
  return pos + 1;
}

function commit(tr: Transaction, pos: number, table: PMNode, next: PMNode, focus?: { row: number; col: number }): boolean {
  if (next.eq(table)) return false;
  tr.replaceWith(pos, pos + table.nodeSize, next);
  const inside = focus ? textPosInCell(next, pos, focus.row, focus.col) : pos + 1;
  const target = Math.min(Math.max(pos + 1, inside), pos + next.nodeSize - 1);
  tr.setSelection(TextSelection.near(tr.doc.resolve(target))).scrollIntoView();
  return true;
}

function numeric(value: string): number | null {
  const trimmed = value.trim();
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function compareCells(a: string, b: string): number {
  const left = numeric(a);
  const right = numeric(b);
  if (left != null && right != null) return left - right;
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

/** Sorts the selected column. A header row stays put. One transaction. */
export function sortTableColumn(state: EditorState, tr: Transaction, direction: "asc" | "desc"): boolean {
  const found = tableAround(state);
  if (!found || !isPlainTable(found.table)) return false;
  const header = headerRows(found.table);
  const rows = rowsOf(found.table);
  const body = rows.slice(header).map((row, index) => ({
    row,
    index,
    text: cellsOf(row)[found.col]?.textContent ?? "",
  }));
  const selected = found.row >= header ? body[found.row - header] : undefined;
  const sign = direction === "asc" ? 1 : -1;
  body.sort((a, b) => {
    const compared = compareCells(a.text, b.text);
    return compared === 0 ? a.index - b.index : compared * sign;
  });
  const nextRows = [...rows.slice(0, header), ...body.map((entry) => entry.row)];
  const focusRow = selected ? header + body.indexOf(selected) : found.row;
  return commit(tr, found.pos, found.table, found.table.type.create(found.table.attrs, nextRows), {
    row: focusRow,
    col: found.col,
  });
}

function moveItems<T>(items: T[], from: number, to: number): T[] | null {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return null;
  const next = items.slice();
  const [item] = next.splice(from, 1);
  if (item === undefined) return null;
  next.splice(to, 0, item);
  return next;
}

/** Moves one column. `to` is the column index it should land on. */
export function moveTableColumn(state: EditorState, tr: Transaction, from: number, to: number, pos?: number): boolean {
  const table = pos == null ? tableAround(state) : nodeTable(state, pos);
  if (!table || !isPlainTable(table.table)) return false;
  const rows = rowsOf(table.table);
  const nextRows = rows.map((row) => {
    const cells = moveItems(cellsOf(row), from, to);
    return cells ? row.type.create(row.attrs, cells) : row;
  });
  if (nextRows.every((row, index) => row.eq(rows[index]!))) return false;
  const row = tableAround(state)?.row ?? 0;
  return commit(tr, table.pos, table.table, table.table.type.create(table.table.attrs, nextRows), { row, col: to });
}

/** Moves one row. `to` is the row index it should land on. */
export function moveTableRow(state: EditorState, tr: Transaction, from: number, to: number, pos?: number): boolean {
  const table = pos == null ? tableAround(state) : nodeTable(state, pos);
  if (!table || !isPlainTable(table.table)) return false;
  const rows = moveItems(rowsOf(table.table), from, to);
  if (!rows) return false;
  const col = tableAround(state)?.col ?? 0;
  return commit(tr, table.pos, table.table, table.table.type.create(table.table.attrs, rows), { row: to, col });
}

function nodeTable(state: EditorState, pos: number): { table: PMNode; pos: number } | null {
  const table = state.doc.nodeAt(pos);
  if (!table || table.type.name !== "table") return null;
  return { table, pos };
}

/** Moves the selected column by one, toward the start (`-1`) or the end (`1`). */
export function nudgeTableColumn(state: EditorState, tr: Transaction, delta: -1 | 1): boolean {
  const found = tableAround(state);
  if (!found) return false;
  return moveTableColumn(state, tr, found.col, found.col + delta);
}

/** Moves the selected row by one. */
export function nudgeTableRow(state: EditorState, tr: Transaction, delta: -1 | 1): boolean {
  const found = tableAround(state);
  if (!found) return false;
  return moveTableRow(state, tr, found.row, found.row + delta);
}

/** Adds a column after the last one, or a row after the last one. */
export function appendTableEdge(state: EditorState, tr: Transaction, pos: number, edge: "column" | "row"): boolean {
  const table = state.doc.nodeAt(pos);
  if (!table || table.type.name !== "table") return false;
  const map = TableMap.get(table);
  const rect = { map, table, tableStart: pos + 1, left: 0, top: 0, right: map.width, bottom: map.height };
  if (edge === "column") addColumn(tr, rect, map.width);
  else addRow(tr, rect, map.height);
  return true;
}

/** How wide a column becomes after a drag. RTL grows the column when the pointer moves toward the inline end. */
export function resizedWidth(startWidth: number, startX: number, clientX: number, direction: "ltr" | "rtl", min = 25): number {
  const delta = clientX - startX;
  const next = direction === "rtl" ? startWidth - delta : startWidth + delta;
  return Math.max(min, Math.round(next));
}
