import type { ResolvedPos } from "@tiptap/pm/model";
import { Columns2, Columns3, Columns4, type LucideIcon } from "lucide-react";
import {
  SLASH_CATEGORY_ADVANCED,
  SLASH_CATEGORY_ORDER,
  type SlashCategory,
  type SlashItem,
} from "../../../editor-core/slash/items";
import { columnLimits, type ColumnsOptions } from "./columnsRepair";

const COLUMN_ICONS: Record<number, LucideIcon> = {
  2: Columns2,
  3: Columns3,
  4: Columns4,
};

const COLUMN_WORDS = ["", "", "two", "three", "four", "five"];

function insideColumn($pos: ResolvedPos): boolean {
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    if ($pos.node(depth).type.name === "column") return true;
  }
  return false;
}

function columnSlashItem(count: number): SlashItem {
  const word = COLUMN_WORDS[count] ?? String(count);
  return {
    id: `columns-${count}`,
    type: "columns",
    label: `${count} columns`,
    description: `Create ${word} columns of blocks`,
    keywords: ["columns", "layout", "column", String(count), word],
    icon: COLUMN_ICONS[count] ?? Columns4,
    category: SLASH_CATEGORY_ADVANCED,
    isAvailable: (editor) => !insideColumn(editor.state.selection.$from),
    command: (editor, range) => {
      editor.chain().focus().deleteRange(range).insertColumns(count).run();
    },
  };
}

/** One slash row per column count, from `min` through `max` (2 to 5 by default, as in Notion). */
export function columnsSlashCategory(options?: ColumnsOptions): SlashCategory {
  const { min, max } = columnLimits(options);
  const items: SlashItem[] = [];
  for (let count = min; count <= max; count += 1) items.push(columnSlashItem(count));
  return {
    id: SLASH_CATEGORY_ADVANCED,
    title: "Advanced",
    order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED],
    items,
  };
}

export const COLUMNS_SLASH_CATEGORY: SlashCategory = columnsSlashCategory();
