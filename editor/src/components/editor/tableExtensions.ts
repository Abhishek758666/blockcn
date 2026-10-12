import { Extension } from "@tiptap/core";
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

/** Table node kit (table/row/cell/header) with resizable columns. */
export const tableExtensions = [
  TableKit.configure({
    table: {
      resizable: true,
      HTMLAttributes: {
        class: "notion-table",
      },
    },
  }),
  TableCellBackground,
];
