import { Extension, type Editor } from "@tiptap/core";
import { TableKit } from "@tiptap/extension-table";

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
        HTMLAttributes: {
          class: "notion-table",
        },
      },
    }),
    ...(cellBackgrounds ? [TableCellBackground] : []),
  ];
}

export const tableExtensions = createTableExtensions();
