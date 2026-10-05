import { TableKit } from "@tiptap/extension-table";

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
];
