import type { Node as PMNode } from "@tiptap/pm/model";
import { TableView } from "@tiptap/extension-table";
import type { EditorView, ViewMutationRecord } from "@tiptap/pm/view";
import { editorDirection } from "../../editor-core/direction";
import { getMessages } from "../../editor-core/i18n/I18n";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { appendTableEdge, moveTableColumn, moveTableRow } from "./tableOps";
import { tableEditor } from "./tableResize";

/**
 * The resizable table, plus hover controls: a grip per row and column, and
 * a "+" that adds a row or a column at the end.
 */
export class BlockcnTableView extends TableView {
  private readonly editorView: EditorView | undefined;
  private readonly chrome: HTMLDivElement;

  constructor(node: PMNode, cellMinWidth: number, view?: EditorView, HTMLAttributes: Record<string, unknown> = {}) {
    super(node, cellMinWidth, view, HTMLAttributes);
    this.editorView = view;
    this.table.classList.add("notion-table");
    this.chrome = document.createElement("div");
    this.chrome.className = "table-chrome";
    this.chrome.contentEditable = "false";
    this.dom.appendChild(this.chrome);
    this.dom.classList.add("blockcn-table");
    this.renderChrome();
  }

  update(node: PMNode): boolean {
    const ok = super.update(node);
    if (ok) this.renderChrome();
    return ok;
  }

  ignoreMutation(mutation: ViewMutationRecord): boolean {
    const target = mutation.target;
    if (target instanceof Node && this.chrome.contains(target)) return true;
    return super.ignoreMutation(mutation);
  }

  private labels() {
    const editor = this.editorView ? tableEditor(this.editorView) : null;
    return getMessages(editor).table;
  }

  private renderChrome() {
    const view = this.editorView;
    if (!view) return;
    const locked = !view.editable || isEditorLocked(view.state);
    this.chrome.replaceChildren();
    if (locked) return;
    const labels = this.labels();
    const pos = () => this.tablePos();
    const columns = this.colgroup.childElementCount || this.node.firstChild?.childCount || 0;
    const rows = this.node.childCount;

    const colGrips = document.createElement("div");
    colGrips.className = "table-col-grips";
    const widths = Array.from(this.colgroup.children, (col) => {
      const width = col instanceof HTMLElement ? col.style.width : "";
      return width || "1fr";
    });
    colGrips.style.gridTemplateColumns = (widths.length ? widths : Array(columns).fill("1fr")).join(" ");
    for (let index = 0; index < columns; index += 1) {
      colGrips.appendChild(this.grip(labels.dragColumn, "column", index, pos));
    }

    const rowGrips = document.createElement("div");
    rowGrips.className = "table-row-grips";
    for (let index = 0; index < rows; index += 1) {
      const grip = this.grip(labels.dragRow, "row", index, pos);
      const height = this.table.rows[index]?.offsetHeight;
      if (height) grip.style.height = `${height}px`;
      rowGrips.appendChild(grip);
    }

    const addColumn = this.adder(labels.addColumnAfter, () => {
      const at = pos();
      if (at == null) return;
      const tr = view.state.tr;
      if (appendTableEdge(view.state, tr, at, "column")) view.dispatch(tr);
    });
    addColumn.classList.add("table-add-column");
    const addRow = this.adder(labels.addRowBelow, () => {
      const at = pos();
      if (at == null) return;
      const tr = view.state.tr;
      if (appendTableEdge(view.state, tr, at, "row")) view.dispatch(tr);
    });
    addRow.classList.add("table-add-row");

    this.chrome.append(colGrips, rowGrips, addColumn, addRow);
    requestAnimationFrame(() => {
      if (!rowGrips.isConnected) return;
      Array.from(rowGrips.children).forEach((grip, index) => {
        const height = this.table.rows[index]?.offsetHeight;
        if (grip instanceof HTMLElement && height) grip.style.height = `${height}px`;
      });
    });
  }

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
    button.textContent = "+";
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", onClick);
    return button;
  }

  private grip(label: string, axis: "column" | "row", index: number, pos: () => number | null): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "table-grip";
    button.setAttribute("aria-label", label);
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("keydown", (event) => {
      const view = this.editorView;
      const at = pos();
      if (!view || at == null) return;
      const dir = editorDirection(tableEditor(view));
      if (axis === "column" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        const towardStart = event.key === "ArrowLeft" ? dir !== "rtl" : dir === "rtl";
        const tr = view.state.tr;
        if (moveTableColumn(view.state, tr, index, index + (towardStart ? -1 : 1), at)) view.dispatch(tr);
      }
      if (axis === "row" && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        const tr = view.state.tr;
        if (moveTableRow(view.state, tr, index, index + (event.key === "ArrowUp" ? -1 : 1), at)) view.dispatch(tr);
      }
    });
    button.addEventListener("pointerdown", (event) => this.startDrag(event, button, axis, index, pos));
    return button;
  }

  private startDrag(event: PointerEvent, grip: HTMLButtonElement, axis: "column" | "row", index: number, pos: () => number | null) {
    if (event.button !== 0) return;
    const view = this.editorView;
    if (!view) return;
    event.preventDefault();
    grip.setPointerCapture(event.pointerId);
    const origin = axis === "column" ? event.clientX : event.clientY;
    let moved = false;
    const move = (pointer: PointerEvent) => {
      const current = axis === "column" ? pointer.clientX : pointer.clientY;
      if (Math.abs(current - origin) > 4) moved = true;
    };
    const finish = (pointer: PointerEvent) => {
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", finish);
      if (!moved) return;
      const at = pos();
      if (at == null) return;
      const target = axis === "column" ? indexAt(this.table.rows[0]?.cells, pointer.clientX, "x") : indexAt(this.table.rows, pointer.clientY, "y");
      if (target == null) return;
      const tr = view.state.tr;
      const applied = axis === "column"
        ? moveTableColumn(view.state, tr, index, target, at)
        : moveTableRow(view.state, tr, index, target, at);
      if (applied) view.dispatch(tr);
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", finish);
  }
}

function indexAt(items: ArrayLike<{ getBoundingClientRect(): DOMRect }> | undefined, client: number, axis: "x" | "y"): number | null {
  if (!items) return null;
  for (let index = 0; index < items.length; index += 1) {
    const rect = items[index]?.getBoundingClientRect();
    if (!rect) continue;
    const start = axis === "x" ? rect.left : rect.top;
    const end = axis === "x" ? rect.right : rect.bottom;
    if (client >= start && client <= end) return index;
  }
  return items.length ? items.length - 1 : null;
}
