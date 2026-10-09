import type { Editor } from "@tiptap/core";
import type { LucideIcon } from "lucide-react";
import {
  Code2,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Pilcrow,
  Quote,
} from "lucide-react";
import type { BlockType } from "@/editor-core/schema/types";
import { BLOCK_TYPE_META } from "@/editor-core/schema/types";

export type SlashCategoryId = "ai" | "basic" | "media" | "advanced";

export interface SlashItem {
  id: string;
  /** Set when the item maps to a real editor block command. */
  type: BlockType | null;
  label: string;
  description: string;
  keywords: string[];
  icon: LucideIcon;
  category: SlashCategoryId;
  disabled?: boolean;
  command: (editor: Editor, range: { from: number; to: number }) => void;
}

export interface SlashCategory {
  id: SlashCategoryId;
  title: string;
  items: SlashItem[];
}

/** Deletes `range` and inserts an atomic block node — shared by addons that contribute their own slash items. */
export function insertAtomBlock(
  editor: Editor,
  range: { from: number; to: number },
  type: string,
  attrs: Record<string, unknown> = {},
) {
  const nodeType = editor.schema.nodes[type];
  if (!nodeType) return;

  editor
    .chain()
    .focus()
    .deleteRange(range)
    .insertContent(nodeType.create(attrs))
    .run();

  const pos = editor.state.selection.from - 1;
  if (editor.state.doc.nodeAt(pos)?.type.name === type) {
    editor.commands.setNodeSelection(pos);
  }
}

const blockCommands: Record<BlockType, SlashItem["command"]> = {
  paragraph: (editor, range) =>
    editor.chain().focus().deleteRange(range).setParagraph().run(),
  heading1: (editor, range) =>
    editor
      .chain()
      .focus()
      .deleteRange(range)
      .setNode("heading", { level: 1 })
      .run(),
  heading2: (editor, range) =>
    editor
      .chain()
      .focus()
      .deleteRange(range)
      .setNode("heading", { level: 2 })
      .run(),
  heading3: (editor, range) =>
    editor
      .chain()
      .focus()
      .deleteRange(range)
      .setNode("heading", { level: 3 })
      .run(),
  heading4: (editor, range) =>
    editor
      .chain()
      .focus()
      .deleteRange(range)
      .setNode("heading", { level: 4 })
      .run(),
  bulletList: (editor, range) =>
    editor.chain().focus().deleteRange(range).toggleBulletList().run(),
  orderedList: (editor, range) =>
    editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
  taskList: (editor, range) =>
    editor.chain().focus().deleteRange(range).toggleTaskList().run(),
  blockquote: (editor, range) =>
    editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
  codeBlock: (editor, range) =>
    editor.chain().focus().deleteRange(range).toggleCodeBlock().run(),
  horizontalRule: (editor, range) =>
    editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
};

export function blockItem(
  type: BlockType,
  icon: LucideIcon,
  category: SlashCategoryId,
  overrides?: Partial<Pick<SlashItem, "label" | "description" | "keywords">>,
): SlashItem {
  const meta = BLOCK_TYPE_META[type];
  return {
    id: type,
    type,
    label: overrides?.label ?? meta.label,
    description: overrides?.description ?? meta.description,
    keywords: overrides?.keywords ?? meta.keywords,
    icon,
    category,
    command: blockCommands[type],
  };
}

/** Core slash menu catalog — just the always-available basic blocks. Addons contribute their own categories. */
export const CORE_SLASH_CATEGORIES: SlashCategory[] = [
  {
    id: "basic",
    title: "Basic",
    items: [
      blockItem("paragraph", Pilcrow, "basic"),
      blockItem("heading1", Heading1, "basic"),
      blockItem("heading2", Heading2, "basic"),
      blockItem("heading3", Heading3, "basic"),
      blockItem("bulletList", List, "basic", { label: "Bullet list" }),
      blockItem("orderedList", ListOrdered, "basic", {
        label: "Numbered list",
      }),
      blockItem("blockquote", Quote, "basic", { label: "Quote" }),
      blockItem("codeBlock", Code2, "basic", { label: "Code" }),
      blockItem("taskList", ListTodo, "basic", { label: "To-do list" }),
      blockItem("horizontalRule", Minus, "basic", { label: "Separator" }),
    ],
  },
];

/** Combines category lists by `id`, concatenating items — lets each addon contribute to a shared category (e.g. "advanced"). */
export function mergeSlashCategories(
  categoryLists: SlashCategory[][],
): SlashCategory[] {
  const byId = new Map<SlashCategoryId, SlashCategory>();
  for (const categories of categoryLists) {
    for (const category of categories) {
      const existing = byId.get(category.id);
      if (existing) {
        existing.items = [...existing.items, ...category.items];
      } else {
        byId.set(category.id, { ...category, items: [...category.items] });
      }
    }
  }
  return [...byId.values()];
}

function matchesQuery(item: SlashItem, query: string) {
  return (
    item.label.toLowerCase().includes(query) ||
    item.description.toLowerCase().includes(query) ||
    item.keywords.some((keyword) => keyword.includes(query)) ||
    item.id.toLowerCase().includes(query)
  );
}

/** Returns categories with only matching items (empty categories dropped). */
export function filterSlashCategories(
  categories: SlashCategory[],
  query: string,
): SlashCategory[] {
  const q = query.trim().toLowerCase();
  if (!q) return categories;

  return categories
    .map((category) => ({
      ...category,
      items: category.items.filter((item) => matchesQuery(item, q)),
    }))
    .filter((category) => category.items.length > 0);
}

/** Flat filtered list — used for keyboard selection indices. */
export function filterSlashItems(
  categories: SlashCategory[],
  query: string,
): SlashItem[] {
  return filterSlashCategories(categories, query).flatMap(
    (category) => category.items,
  );
}
