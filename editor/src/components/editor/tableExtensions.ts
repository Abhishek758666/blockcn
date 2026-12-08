import { Extension, type Editor } from "@tiptap/core";
import { TableKit } from "@tiptap/extension-table";
import { BlockcnTableView } from "./tableView";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { forgetTableEditor, rememberTableEditor, rtlColumnResize } from "./tableResize";
import { nudgeTableColumn, nudgeTableRow, sortTableColumn, tableAround } from "./tableOps";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { TABLE_CARET_EVENT, TABLE_FOCUS_GRIP_EVENT, TABLE_LOCK_EVENT, type TableCellEventDetail } from "./tableView";

function tableDom(view: EditorView, pos: number): HTMLElement | null {
  const dom = view.nodeDOM(pos);
  return dom instanceof HTMLElement ? dom : null;
}

function emit(target: HTMLElement | null, name: string, detail: TableCellEventDetail | null) {
  target?.dispatchEvent(new CustomEvent(name, { detail }));
}

/** Tells each table which cell holds the caret, so its grips can follow it on touch screens. */
const tableCaret = new Plugin({
  key: new PluginKey("blockcnTableCaret"),
  view(view) {
    let current: HTMLElement | null = null;
    const sync = (next: EditorView) => {
      const found = tableAround(next.state);
      const dom = found ? tableDom(next, found.pos) : null;
      if (current && current !== dom) emit(current, TABLE_CARET_EVENT, null);
      current = dom;
      if (found) emit(dom, TABLE_CARET_EVENT, { row: found.row, col: found.col });
    };
    sync(view);
    return {
      update: (next, prev) => {
        if (next.state.selection.eq(prev.selection) && next.state.doc.eq(prev.doc)) return;
        sync(next);
      },
      destroy: () => emit(current, TABLE_CARET_EVENT, null),
    };
  },
});

/**
 * Tells each table when editing turns on or off (`setEditable`, `lockEditor`),
 * so its grips and add bars show only while the table can change. Node views
 * only update when their node does, and Tiptap adds its plugins after the
 * first render, so the tables are also told once when this view starts.
 */
const tableLock = new Plugin({
  key: new PluginKey("blockcnTableLock"),
  view(view) {
    const lockKey = (next: EditorView) => `${next.editable}|${isEditorLocked(next.state)}`;
    let last = lockKey(view);
    const notify = (next: EditorView) => {
      next.dom.querySelectorAll(".blockcn-table").forEach((table) => table.dispatchEvent(new Event(TABLE_LOCK_EVENT)));
    };
    notify(view);
    return {
      update: (next) => {
        const key = lockKey(next);
        if (key === last) return;
        last = key;
        notify(next);
      },
    };
  },
});

/** `backgroundColor` and `textColor` on cells and headers, set from the row and column menus. */
const TableCellBackground = Extension.create({
  name: "tableCellBackground",
  addGlobalAttributes() {
    return [
      {
        types: ["tableCell", "tableHeader"],
        attributes: {
          backgroundColor: {
            default: null,
            parseHTML: (element) => element.style.backgroundColor || null,
            renderHTML: (attributes) => {
              const color = attributes.backgroundColor;
              if (typeof color !== "string" || !color) return {};
              return { style: `background-color: ${color}` };
            },
          },
          textColor: {
            default: null,
            parseHTML: (element) => element.style.color || null,
            renderHTML: (attributes) => {
              const color = attributes.textColor;
              if (typeof color !== "string" || !color) return {};
              return { style: `color: ${color}` };
            },
          },
        },
      },
    ];
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tableChrome: {
      /** Sorts the current column. A header row stays where it is. */
      sortTableColumn: (direction: "asc" | "desc") => ReturnType;
      /** Moves the current column toward the start (`-1`) or the end (`1`). */
      nudgeTableColumn: (delta: -1 | 1) => ReturnType;
      /** Moves the current row up (`-1`) or down (`1`). */
      nudgeTableRow: (delta: -1 | 1) => ReturnType;
    };
  }
}

const TableChrome = Extension.create({
  name: "tableChrome",

  onCreate() {
    rememberTableEditor(this.editor.view, this.editor);
  },

  onDestroy() {
    forgetTableEditor(this.editor.view);
  },

  addCommands() {
    return {
      sortTableColumn: (direction) => ({ state, tr }) => sortTableColumn(state, tr, direction),
      nudgeTableColumn: (delta) => ({ state, tr }) => nudgeTableColumn(state, tr, delta),
      nudgeTableRow: (delta) => ({ state, tr }) => nudgeTableRow(state, tr, delta),
    };
  },

  addKeyboardShortcuts() {
    // The formatting toolbar takes this key when text is selected; with a caret in a cell, it reaches the row grip.
    const binding = this.editor.storage.editorCommands?.shortcuts?.focusToolbar ?? "Alt-F10";
    const keys = binding === false ? [] : typeof binding === "string" ? [binding] : [...binding];
    const focusGrip = () => {
      const { state, view } = this.editor;
      if (!state.selection.empty || !this.editor.isEditable) return false;
      const found = tableAround(state);
      if (!found) return false;
      emit(tableDom(view, found.pos), TABLE_FOCUS_GRIP_EVENT, { row: found.row, col: found.col });
      return true;
    };
    return Object.fromEntries(keys.map((key) => [key, focusGrip]));
  },

  addProseMirrorPlugins() {
    return [rtlColumnResize(this.editor), tableCaret, tableLock];
  },
});

/** Table node kit (table/row/cell/header) with resizable columns and cell backgrounds. */
export interface TableOptions {
  /** Column drag handles. Defaults to true. */
  resizable?: boolean;
  /** `backgroundColor` and `textColor` on cells and headers, set from the row and column menus. Defaults to true. */
  cellBackgrounds?: boolean;
}

export function tableCellBackgrounds(editor: Editor) {
  // Tiptap clears `schema` on destroy, and StrictMode renders the menus once more with that editor.
  if (editor.isDestroyed) return false;
  const attrs = editor.schema.nodes.tableCell?.spec.attrs;
  return attrs != null && "backgroundColor" in attrs;
}

export function createTableExtensions({ resizable = true, cellBackgrounds = true }: TableOptions = {}) {
  return [
    TableKit.configure({
      table: {
        resizable,
        View: BlockcnTableView,
        HTMLAttributes: {
          class: "notion-table",
        },
      },
    }),
    ...(cellBackgrounds ? [TableCellBackground] : []),
    TableChrome,
  ];
}

export const tableExtensions = createTableExtensions();
