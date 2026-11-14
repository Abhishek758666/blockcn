import { Extension, type Editor } from "@tiptap/core";
import { TableKit } from "@tiptap/extension-table";
import { BlockcnTableView } from "./tableView";
import { forgetTableEditor, rememberTableEditor, rtlColumnResize } from "./tableResize";
import { nudgeTableColumn, nudgeTableRow, sortTableColumn } from "./tableOps";

/** `backgroundColor` on cells and headers, set from the table toolbar. */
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

  addProseMirrorPlugins() {
    return [rtlColumnResize(this.editor)];
  },
});

/** Table node kit (table/row/cell/header) with resizable columns and cell backgrounds. */
export interface TableOptions {
  /** Column drag handles. Defaults to true. */
  resizable?: boolean;
  /** `backgroundColor` on cells and headers, set from the table toolbar. Defaults to true. */
  cellBackgrounds?: boolean;
}

export function tableCellBackgrounds(editor: Editor) {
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
