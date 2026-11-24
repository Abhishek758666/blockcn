import type { Node as PMNode } from "@tiptap/pm/model";
import { TableView } from "@tiptap/extension-table";
import type { EditorView, ViewMutationRecord } from "@tiptap/pm/view";
import { getMessages } from "../../editor-core/i18n/I18n";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { appendTableEdge } from "./tableOps";
import { tableEditor } from "./tableResize";

/**
 * The resizable table, plus hover controls: a bar along the end and the
 * bottom that adds a column or a row. Rows and columns move from the table
 * toolbar.
 *
 * The table scrolls sideways inside its own scroller, so the wrapper itself
 * never scrolls. The add-row bar sits in a frame sized to the table and
 * scrolls with it. The add-column bar sits outside the scroller, pinned to
 * the wrapper's end edge, so the table keeps the full width.
 */
export class BlockcnTableView extends TableView {
  private readonly editorView: EditorView | undefined;
  private readonly chrome: HTMLDivElement;
  private readonly edge: HTMLDivElement;

  constructor(node: PMNode, cellMinWidth: number, view?: EditorView, HTMLAttributes: Record<string, unknown> = {}) {
    super(node, cellMinWidth, view, HTMLAttributes);
    this.editorView = view;
    this.table.classList.add("notion-table");
    const scroller = document.createElement("div");
    scroller.className = "table-scroll";
    const frame = document.createElement("div");
    frame.className = "table-frame";
    this.dom.insertBefore(scroller, this.table);
    scroller.appendChild(frame);
    frame.appendChild(this.table);
    this.chrome = document.createElement("div");
    this.chrome.className = "table-chrome";
    this.chrome.contentEditable = "false";
    frame.appendChild(this.chrome);
    this.edge = document.createElement("div");
    this.edge.className = "table-edge";
    this.edge.contentEditable = "false";
    this.dom.appendChild(this.edge);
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
    if (target instanceof Node && (this.chrome.contains(target) || this.edge.contains(target))) return true;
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
    this.edge.replaceChildren();
    if (locked) return;
    const labels = this.labels();
    const pos = () => this.tablePos();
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

    this.chrome.append(addRow);
    this.edge.append(addColumn);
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
    button.title = label;
    button.appendChild(plusIcon());
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", onClick);
    return button;
  }
}

function plusIcon(): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M8 3.5v9M3.5 8h9");
  svg.appendChild(path);
  return svg;
}
