import { Table } from "lucide-react";
import {
  SLASH_CATEGORY_ADVANCED,
  SLASH_CATEGORY_ORDER,
  type SlashCategory,
} from "../../editor-core/slash/items";

/** Slash menu entry contributed by table-toolbar — merges with excalidraw-block's "Advanced" category via `mergeSlashCategories`. */
export const TABLE_SLASH_CATEGORY: SlashCategory = {
  id: SLASH_CATEGORY_ADVANCED,
  title: "Advanced",
  order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED],
  items: [
    {
      id: "table",
      type: null,
      label: "Table",
      description: "Insert a table",
      keywords: ["table", "grid", "spreadsheet", "advanced"],
      icon: Table,
      category: SLASH_CATEGORY_ADVANCED,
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
