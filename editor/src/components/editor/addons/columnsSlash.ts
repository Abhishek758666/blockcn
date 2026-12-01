import type { Editor } from "@tiptap/core";
import type { ResolvedPos } from "@tiptap/pm/model";
import { BetweenVerticalEnd, Columns2, Columns3, Columns4, type LucideIcon } from "lucide-react";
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

/** How many columns the layout around `$pos` has, or 0 outside a column. */
function columnCount($pos: ResolvedPos): number {
  for (let depth = $pos.depth; depth > 1; depth -= 1) {
    if ($pos.node(depth).type.name === "column") return $pos.node(depth - 1).childCount;
  }
  return 0;
}

function insideColumn($pos: ResolvedPos): boolean {
  return columnCount($pos) > 0;
}

/**
 * The nested column node views can leave the DOM caret in the paragraph after
 * the new layout. Put it back in the last column so the next characters land there.
 */
function focusLastColumn(editor: Editor) {
  const { doc, selection } = editor.state;
  let columnsPos: number | null = null;
  const $from = selection.$from;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if ($from.node(depth).type.name === "columns") {
      columnsPos = $from.before(depth);
      break;
    }
  }
  if (columnsPos == null && $from.depth >= 1) {
    const index = $from.index(0);
    const parent = $from.node(0);
    if (index > 0 && parent.child(index - 1).type.name === "columns") {
      columnsPos = 0;
      for (let child = 0; child < index - 1; child += 1) columnsPos += parent.child(child).nodeSize;
    }
  }
  if (columnsPos == null) return;
  const columns = doc.nodeAt(columnsPos);
  if (!columns) return;
  let at = columnsPos + 1;
  columns.forEach((column, offset, index) => {
    if (index !== columns.childCount - 1) return;
    const block = column.firstChild;
    at = columnsPos + 1 + offset + 1 + (block?.isTextblock ? 1 : 0);
  });
  editor.chain().setTextSelection(at).focus().run();
  // Column node views attach their content on the next frame. Until then the DOM
  // caret stays in the paragraph after the layout, and the following keystrokes
  // land there. Place the caret once the position maps inside the column.
  if (typeof requestAnimationFrame !== "function") return;
  const place = (framesLeft: number) => {
    if (editor.isDestroyed || editor.state.selection.from !== at) return;
    const domPos = editor.view.domAtPos(at);
    const mappedEl = domPos.node instanceof Element ? domPos.node : domPos.node.parentElement;
    if (!mappedEl?.closest("[data-column]")) {
      if (framesLeft > 0) requestAnimationFrame(() => place(framesLeft - 1));
      return;
    }
    const anchor = window.getSelection()?.anchorNode ?? null;
    const anchorEl = anchor instanceof Element ? anchor : anchor?.parentElement ?? null;
    if (anchorEl?.closest("[data-column]")) return;
    // setTextSelection updates the editor state, but the view keeps the DOM caret
    // in the paragraph after the layout. Put the caret on the resolved DOM position.
    const range = document.createRange();
    range.setStart(domPos.node, domPos.offset);
    range.collapse(true);
    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
  };
  requestAnimationFrame(() => place(1));
}

/**
 * Adds a column beside the caret's: the keyboard and touch way to grow a
 * layout, which otherwise takes a drag. Backspace in an empty column removes it.
 */
function addColumnSlashItem(max: number): SlashItem {
  return {
    id: "column-add",
    type: null,
    label: "Add column",
    description: "Add an empty column beside this one",
    keywords: ["column", "columns", "add", "layout"],
    icon: BetweenVerticalEnd,
    category: SLASH_CATEGORY_ADVANCED,
    isAvailable: (editor) => {
      const count = columnCount(editor.state.selection.$from);
      return count > 0 && count < max;
    },
    command: (editor, range) => {
      editor.chain().focus().deleteRange(range).insertColumnAfter().run();
    },
  };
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
      focusLastColumn(editor);
    },
  };
}

/** One slash row per column count, from `min` through `max` (2 to 5 by default, as in Notion). */
export function columnsSlashCategory(options?: ColumnsOptions): SlashCategory {
  const { min, max } = columnLimits(options);
  const items: SlashItem[] = [];
  for (let count = min; count <= max; count += 1) items.push(columnSlashItem(count));
  items.push(addColumnSlashItem(max));
  return {
    id: SLASH_CATEGORY_ADVANCED,
    title: "Advanced",
    order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED],
    items,
  };
}

export const COLUMNS_SLASH_CATEGORY: SlashCategory = columnsSlashCategory();
