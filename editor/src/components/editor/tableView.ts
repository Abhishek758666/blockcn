import type { Node as PMNode } from "@tiptap/pm/model";
import { TableView } from "@tiptap/extension-table";
import { closeHistory } from "@tiptap/pm/history";
import { TableMap } from "@tiptap/pm/tables";
import type { EditorView, ViewMutationRecord } from "@tiptap/pm/view";
import { editorDirection } from "../../editor-core/direction";
import { getMessages } from "../../editor-core/i18n/I18n";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { appendTableEdge, isPlainTable, moveTableColumn, moveTableRow, selectTableLine, type TableAxis } from "./tableOps";
import { tableEditor } from "./tableResize";

/** Sent on the table's DOM with the caret's cell, or null when the caret leaves the table. */
export const TABLE_CARET_EVENT = "blockcn-table-caret";
/** Sent on the table's DOM to focus the row grip of a cell (Alt+F10 from a cell). */
export const TABLE_FOCUS_GRIP_EVENT = "blockcn-table-focus-grip";
/** Sent on each table's DOM when the editor turns read-only or editable, or is locked or unlocked. */
export const TABLE_LOCK_EVENT = "blockcn-table-lock";
/** Sent on the editor's DOM when a grip is clicked. `TableHandleMenu` opens its menu. */
export const TABLE_MENU_EVENT = "blockcn-table-menu";

export interface TableCellEventDetail {
  row: number;
  col: number;
}

export interface TableMenuEventDetail {
  axis: TableAxis;
  index: number;
  tablePos: number;
  /** The grip that opened the menu. It carries `data-open` while the menu is open. */
  anchor: HTMLElement;
}

const DRAG_THRESHOLD = 4;

/**
 * The resizable table, with Notion-style hover controls:
 *
 * - a grip on the start edge of the hovered row and on the top edge of the
 *   hovered column. Click opens the row or column menu (`TableHandleMenu`),
 *   drag reorders, and Arrow keys move the line by one.
 * - a bar along the end and the bottom that adds a column or a row.
 *
 * The table scrolls sideways inside its own scroller, so the wrapper itself
 * never scrolls. The column grip and the add-row bar sit in a frame sized to
 * the table and scroll with it. The row grip and the add-column bar sit
 * outside the scroller, so the table keeps the full width.
 */
export class BlockcnTableView extends TableView {
  private readonly editorView: EditorView | undefined;
  private readonly scroller: HTMLDivElement;
  private readonly chrome: HTMLDivElement;
  private readonly edge: HTMLDivElement;
  private readonly rail: HTMLDivElement;
  private readonly rowGrip: HTMLButtonElement;
  private readonly columnGrip: HTMLButtonElement;
  private readonly dropLine: HTMLDivElement;
  private hovered: TableCellEventDetail | null = null;
  private caret: TableCellEventDetail | null = null;
  private dragging = false;

  constructor(node: PMNode, cellMinWidth: number, view?: EditorView, HTMLAttributes: Record<string, unknown> = {}) {
    super(node, cellMinWidth, view, HTMLAttributes);
    this.editorView = view;
    this.table.classList.add("notion-table");
    this.scroller = document.createElement("div");
    this.scroller.className = "table-scroll";
    const frame = document.createElement("div");
    frame.className = "table-frame";
    this.dom.insertBefore(this.scroller, this.table);
    this.scroller.appendChild(frame);
    frame.appendChild(this.table);
    this.chrome = layer("table-chrome");
    frame.appendChild(this.chrome);
    this.edge = layer("table-edge");
    this.rail = layer("table-rail");
    this.dom.append(this.edge, this.rail);
    this.dom.classList.add("blockcn-table");

    this.rowGrip = this.grip("row");
    this.columnGrip = this.grip("column");
    this.dropLine = document.createElement("div");
    this.dropLine.className = "table-drop-line";
    this.dropLine.hidden = true;

    this.dom.addEventListener("mouseover", this.onPointerOver);
    this.dom.addEventListener("mouseleave", this.onPointerLeave);
    this.dom.addEventListener(TABLE_CARET_EVENT, this.onCaret);
    this.dom.addEventListener(TABLE_FOCUS_GRIP_EVENT, this.onFocusGrip);
    this.dom.addEventListener(TABLE_LOCK_EVENT, this.onLockChange);
    this.scroller.addEventListener("scroll", this.reposition, { passive: true });
    this.renderChrome();
  }

  update(node: PMNode): boolean {
    const ok = super.update(node);
    if (ok) {
      this.renderChrome();
      // Row heights settle after the cells render.
      requestAnimationFrame(this.reposition);
    }
    return ok;
  }

  destroy() {
    this.dom.removeEventListener("mouseover", this.onPointerOver);
    this.dom.removeEventListener("mouseleave", this.onPointerLeave);
    this.dom.removeEventListener(TABLE_CARET_EVENT, this.onCaret);
    this.dom.removeEventListener(TABLE_FOCUS_GRIP_EVENT, this.onFocusGrip);
    this.dom.removeEventListener(TABLE_LOCK_EVENT, this.onLockChange);
    this.scroller.removeEventListener("scroll", this.reposition);
  }

  /** Keys and clicks on the grips and bars are theirs, not the editor's. */
  stopEvent(event: Event): boolean {
    const target = event.target;
    return target instanceof Node && [this.chrome, this.edge, this.rail].some((part) => part.contains(target));
  }

  ignoreMutation(mutation: ViewMutationRecord): boolean {
    const target = mutation.target;
    if (target instanceof Node && [this.chrome, this.edge, this.rail].some((part) => part.contains(target))) return true;
    return super.ignoreMutation(mutation);
  }

  private labels() {
    const editor = this.editorView ? tableEditor(this.editorView) : null;
    return getMessages(editor).table;
  }

  private locked(): boolean {
    const view = this.editorView;
    return !view || !view.editable || isEditorLocked(view.state);
  }

  private chromeLocked: boolean | null = null;

  /** Builds the controls once per lock state, so a focused grip keeps focus across document updates. */
  private renderChrome() {
    const view = this.editorView;
    if (!view) return;
    const locked = this.locked();
    if (locked !== this.chromeLocked) {
      this.chromeLocked = locked;
      this.chrome.replaceChildren();
      this.edge.replaceChildren();
      this.rail.replaceChildren();
      if (!locked) {
        const labels = this.labels();
        const addColumn = this.adder(labels.addColumnAfter, () => this.append("column"));
        addColumn.classList.add("table-add-column");
        const addRow = this.adder(labels.addRowBelow, () => this.append("row"));
        addRow.classList.add("table-add-row");
        this.chrome.append(addRow, this.columnGrip, this.dropLine);
        this.edge.append(addColumn);
        this.rail.append(this.rowGrip);
      }
    }
    if (!locked) {
      const labels = this.labels();
      this.rowGrip.setAttribute("aria-label", labels.rowOptions);
      this.rowGrip.title = labels.gripHint;
      this.columnGrip.setAttribute("aria-label", labels.columnOptions);
      this.columnGrip.title = labels.gripHint;
    }
    this.reposition();
  }

  private append(edge: "column" | "row") {
    const view = this.editorView;
    const at = this.tablePos();
    if (!view || at == null || this.locked()) return;
    const tr = view.state.tr;
    if (appendTableEdge(view.state, tr, at, edge)) view.dispatch(tr);
  }

  // Hover and caret tracking --------------------------------------------------

  private readonly onPointerOver = (event: MouseEvent) => {
    if (this.dragging) return;
    const cell = event.target instanceof Element ? event.target.closest("td, th") : null;
    if (!cell || !this.table.contains(cell)) return;
    const found = this.cellIndex(cell as HTMLTableCellElement);
    if (!found || (found.row === this.hovered?.row && found.col === this.hovered.col)) return;
    this.hovered = found;
    this.reposition();
  };

  private readonly onPointerLeave = () => {
    if (this.dragging) return;
    this.hovered = null;
    this.reposition();
  };

  private readonly onCaret = (event: Event) => {
    this.caret = (event as CustomEvent<TableCellEventDetail | null>).detail;
    this.dom.toggleAttribute("data-caret", this.caret != null);
    this.reposition();
  };

  /** Editing turned on or off without a document change, so `update` did not run. */
  private readonly onLockChange = () => {
    this.renderChrome();
  };

  private readonly onFocusGrip = (event: Event) => {
    const detail = (event as CustomEvent<TableCellEventDetail | null>).detail;
    if (!detail || this.locked()) return;
    this.hovered = detail;
    this.reposition();
    this.rowGrip.focus();
  };

  /** The cell the grips belong to: the hovered one, or the caret's. Grips keep their cell while focused or open. */
  private target(): TableCellEventDetail | null {
    const pinned = [this.rowGrip, this.columnGrip].some(
      (grip) => grip.hasAttribute("data-open") || grip === document.activeElement,
    );
    if (pinned) return { row: Number(this.rowGrip.dataset.index), col: Number(this.columnGrip.dataset.index) };
    return this.hovered ?? this.caret;
  }

  private cellIndex(cell: HTMLTableCellElement): TableCellEventDetail | null {
    const row = cell.parentElement;
    if (!(row instanceof HTMLTableRowElement)) return null;
    const rowIndex = Array.prototype.indexOf.call(this.table.rows, row) as number;
    if (rowIndex < 0) return null;
    // A merged cell spans several columns; its first column is its index.
    let col = 0;
    for (const sibling of Array.from(row.cells)) {
      if (sibling === cell) break;
      col += sibling.colSpan || 1;
    }
    try {
      const map = TableMap.get(this.node);
      const pos = map.map[rowIndex * map.width + Math.min(col, map.width - 1)];
      if (pos != null) col = map.findCell(pos).left;
    } catch {
      // Fall back to the DOM count.
    }
    return { row: rowIndex, col };
  }

  private readonly reposition = () => {
    const at = this.target();
    const rowCount = this.table.rows.length;
    const columnCount = this.columnCount();
    const show = at != null && !this.locked() && at.row < rowCount && at.col < columnCount;
    this.rowGrip.hidden = !show;
    this.columnGrip.hidden = !show;
    if (!show || !at) return;
    this.rowGrip.dataset.index = String(at.row);
    this.columnGrip.dataset.index = String(at.col);
    const row = this.table.rows[at.row];
    const columnBox = this.columnBox(at.col);
    if (!row || !columnBox) return;
    const railBox = this.rail.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    // The grips centre on their line (CSS translates them by half their size).
    this.rowGrip.style.top = `${rowBox.top + rowBox.height / 2 - railBox.top}px`;
    const frameBox = this.chrome.getBoundingClientRect();
    this.columnGrip.style.left = `${columnBox.left + columnBox.width / 2 - frameBox.left}px`;
  };

  private columnCount(): number {
    try {
      return TableMap.get(this.node).width;
    } catch {
      return this.table.rows[0]?.cells.length ?? 0;
    }
  }

  /** The horizontal extent of a column, from the first row with a one-column cell there. */
  private columnBox(col: number): { left: number; width: number } | null {
    for (const row of Array.from(this.table.rows)) {
      let index = 0;
      for (const cell of Array.from(row.cells)) {
        const span = cell.colSpan || 1;
        if (index === col && span === 1) {
          const box = cell.getBoundingClientRect();
          return { left: box.left, width: box.width };
        }
        index += span;
        if (index > col) break;
      }
    }
    return null;
  }

  // Grips --------------------------------------------------------------------

  private grip(axis: TableAxis): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `table-grip table-grip-${axis}`;
    button.hidden = true;
    button.dataset.axis = axis;
    button.appendChild(gripIcon(axis));
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("pointerdown", (event) => this.startDrag(event, button, axis));
    // Keyboard activation (Enter, Space) arrives as a click with no pointer.
    button.addEventListener("click", (event) => {
      if (event.detail === 0) this.openMenu(axis, button);
    });
    button.addEventListener("keydown", (event) => this.onGripKey(event, axis));
    button.addEventListener("focus", () => this.reposition());
    button.addEventListener("blur", () => requestAnimationFrame(this.reposition));
    return button;
  }

  private gripIndex(axis: TableAxis): number {
    return Number((axis === "row" ? this.rowGrip : this.columnGrip).dataset.index ?? 0);
  }

  private openMenu(axis: TableAxis, grip: HTMLButtonElement) {
    const view = this.editorView;
    const pos = this.tablePos();
    if (!view || pos == null || this.locked()) return;
    const index = this.gripIndex(axis);
    const tr = view.state.tr;
    if (selectTableLine(view.state, tr, pos, axis, index)) view.dispatch(tr);
    const detail: TableMenuEventDetail = { axis, index, tablePos: pos, anchor: grip };
    // Bubbles, so a menu can listen on the document without waiting for the view to mount.
    view.dom.dispatchEvent(new CustomEvent(TABLE_MENU_EVENT, { detail, bubbles: true }));
  }

  private onGripKey(event: KeyboardEvent, axis: TableAxis) {
    const view = this.editorView;
    if (!view) return;
    if (event.key === "Escape") {
      event.preventDefault();
      view.focus();
      return;
    }
    // Tab steps between the two grips of the same cell.
    if (event.key === "Tab" && (axis === "row") !== event.shiftKey) {
      event.preventDefault();
      (axis === "row" ? this.columnGrip : this.rowGrip).focus();
      return;
    }
    const dir = editorDirection(tableEditor(view));
    let delta = 0;
    if (axis === "row" && event.key === "ArrowUp") delta = -1;
    if (axis === "row" && event.key === "ArrowDown") delta = 1;
    if (axis === "column" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      const towardStart = event.key === "ArrowLeft" ? dir !== "rtl" : dir === "rtl";
      delta = towardStart ? -1 : 1;
    }
    if (delta === 0) return;
    event.preventDefault();
    const from = this.gripIndex(axis);
    this.move(axis, from, from + delta);
  }

  private move(axis: TableAxis, from: number, to: number) {
    const view = this.editorView;
    const pos = this.tablePos();
    if (!view || pos == null || from === to) return;
    // A reorder is its own undo step, even right after typing.
    const tr = closeHistory(view.state.tr);
    const applied = axis === "row" ? moveTableRow(view.state, tr, from, to, pos) : moveTableColumn(view.state, tr, from, to, pos);
    if (!applied) return;
    // The grips follow the line they moved.
    (axis === "row" ? this.rowGrip : this.columnGrip).dataset.index = String(to);
    if (this.hovered) this.hovered = axis === "row" ? { ...this.hovered, row: to } : { ...this.hovered, col: to };
    view.dispatch(tr);
  }

  private startDrag(event: PointerEvent, grip: HTMLButtonElement, axis: TableAxis) {
    if (event.button !== 0 || this.locked()) return;
    event.preventDefault();
    grip.setPointerCapture?.(event.pointerId);
    const origin = axis === "column" ? event.clientX : event.clientY;
    const from = this.gripIndex(axis);
    const canMove = isPlainTable(this.node);
    let slot: number | null = null;
    let moved = false;
    const onMove = (pointer: PointerEvent) => {
      const current = axis === "column" ? pointer.clientX : pointer.clientY;
      if (!moved && Math.abs(current - origin) <= DRAG_THRESHOLD) return;
      if (!canMove) return;
      if (!moved) {
        moved = true;
        this.dragging = true;
        this.dom.setAttribute("data-dragging", axis);
        const view = this.editorView;
        const pos = this.tablePos();
        if (view && pos != null) {
          const tr = view.state.tr;
          if (selectTableLine(view.state, tr, pos, axis, from)) view.dispatch(tr);
        }
      }
      slot = this.dropSlot(axis, pointer);
      this.showDropLine(axis, slot);
    };
    const finish = (pointer: PointerEvent) => {
      grip.removeEventListener("pointermove", onMove);
      grip.removeEventListener("pointerup", finish);
      grip.removeEventListener("pointercancel", cancel);
      grip.releasePointerCapture?.(pointer.pointerId);
      this.endDrag();
      if (!moved) {
        if (pointer.type === "pointerup") this.openMenu(axis, grip);
        return;
      }
      if (slot == null) return;
      // A slot is a gap between lines; landing past the source shifts it by one.
      const to = slot > from ? slot - 1 : slot;
      this.move(axis, from, to);
    };
    const cancel = (pointer: PointerEvent) => {
      moved = false;
      finish(pointer);
    };
    grip.addEventListener("pointermove", onMove);
    grip.addEventListener("pointerup", finish);
    grip.addEventListener("pointercancel", cancel);
  }

  private endDrag() {
    this.dragging = false;
    this.dom.removeAttribute("data-dragging");
    this.dropLine.hidden = true;
  }

  /** The gap (0 … count) nearest the pointer: before the first line whose middle is past it. */
  private dropSlot(axis: TableAxis, pointer: PointerEvent): number {
    const boxes = this.lineBoxes(axis);
    const rtl = axis === "column" && this.editorView != null && editorDirection(tableEditor(this.editorView)) === "rtl";
    for (let index = 0; index < boxes.length; index += 1) {
      const box = boxes[index]!;
      const middle = (box.start + box.end) / 2;
      const client = axis === "row" ? pointer.clientY : pointer.clientX;
      if (rtl ? client > middle : client < middle) return index;
    }
    return boxes.length;
  }

  /** Row boxes top to bottom, or column boxes in document order. */
  private lineBoxes(axis: TableAxis): { start: number; end: number }[] {
    if (axis === "row") {
      return Array.from(this.table.rows, (row) => {
        const box = row.getBoundingClientRect();
        return { start: box.top, end: box.bottom };
      });
    }
    const first = this.table.rows[0];
    return first
      ? Array.from(first.cells, (cell) => {
          const box = cell.getBoundingClientRect();
          return { start: box.left, end: box.right };
        })
      : [];
  }

  private showDropLine(axis: TableAxis, slot: number) {
    const boxes = this.lineBoxes(axis);
    if (boxes.length === 0) return;
    const frame = this.chrome.getBoundingClientRect();
    this.dropLine.hidden = false;
    this.dropLine.dataset.axis = axis;
    if (axis === "row") {
      const edge = slot < boxes.length ? boxes[slot]!.start : boxes[boxes.length - 1]!.end;
      this.dropLine.style.top = `${edge - frame.top}px`;
      this.dropLine.style.left = "";
    } else {
      const rtl = this.editorView != null && editorDirection(tableEditor(this.editorView)) === "rtl";
      // In RTL a column's start edge is its right side.
      const startEdge = (box: { start: number; end: number }) => (rtl ? box.end : box.start);
      const endEdge = (box: { start: number; end: number }) => (rtl ? box.start : box.end);
      const edge = slot < boxes.length ? startEdge(boxes[slot]!) : endEdge(boxes[boxes.length - 1]!);
      this.dropLine.style.left = `${edge - frame.left}px`;
      this.dropLine.style.top = "";
    }
  }

  // Helpers ------------------------------------------------------------------

  private tablePos(): number | null {
    const view = this.editorView;
    if (!view) return null;
    try {
      const inside = view.posAtDOM(this.table, 0);
      const $pos = view.state.doc.resolve(inside);
      for (let depth = $pos.depth; depth > 0; depth -= 1) {
        if ($pos.node(depth).type.name === "table") return $pos.before(depth);
      }
    } catch {
      return null;
    }
    return null;
  }

  private adder(label: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "table-add";
    button.setAttribute("aria-label", label);
    button.title = label;
    button.appendChild(plusIcon());
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", onClick);
    return button;
  }
}

function layer(className: string): HTMLDivElement {
  const element = document.createElement("div");
  element.className = className;
  element.contentEditable = "false";
  return element;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function plusIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "M8 3.5v9M3.5 8h9");
  svg.appendChild(path);
  return svg;
}

/** Six dots: two columns of three for a row grip, two rows of three for a column grip. */
function gripIcon(axis: TableAxis): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", axis === "row" ? "0 0 10 16" : "0 0 16 10");
  svg.setAttribute("aria-hidden", "true");
  for (let a = 0; a < 2; a += 1) {
    for (let b = 0; b < 3; b += 1) {
      const dot = document.createElementNS(SVG_NS, "circle");
      const across = 3 + a * 4;
      const along = 3 + b * 5;
      dot.setAttribute("cx", String(axis === "row" ? across : along));
      dot.setAttribute("cy", String(axis === "row" ? along : across));
      dot.setAttribute("r", "1.25");
      svg.appendChild(dot);
    }
  }
  return svg;
}
