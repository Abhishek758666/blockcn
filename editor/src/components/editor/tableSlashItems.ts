import { Table } from "lucide-react";
import type { SlashCategory } from "@/editor-core/slash/items";

/** Slash menu entry contributed by table-toolbar — merges with excalidraw-block's "Advanced" category via `mergeSlashCategories`. */
export const TABLE_SLASH_CATEGORY: SlashCategory = {
  id: "advanced",
  title: "Advanced",
  items: [
    {
      id: "table",
      type: null,
      label: "Table",
      description: "Insert a table",
      keywords: ["table", "grid", "spreadsheet", "advanced"],
      icon: Table,
      category: "advanced",
      command: (editor, range) => {
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
          .run();
      },
    },
  ],
};
