import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import type { BlockIcon } from "../icon";
import type { Messages } from "../i18n/messages";
import { getTopLevelBlockAt } from "../commands/blockCommands";
import { coreBlockAvailable } from "../schema/coreAvailability";
import { BLOCK_TYPE_META, type CoreBlockType } from "../schema/types";
import { rankByScore, slashFieldScore } from "./slashScore";

/** Any category id. Built-in ids are the `SLASH_CATEGORY_*` constants. */
export type SlashCategoryId = string;

export const SLASH_CATEGORY_BASIC = "basic";
export const SLASH_CATEGORY_MEDIA = "media";
export const SLASH_CATEGORY_ADVANCED = "advanced";
export const SLASH_CATEGORY_AI = "ai";

/** Lower numbers sort first. Categories without `order` follow these. */
export const SLASH_CATEGORY_ORDER = {
  [SLASH_CATEGORY_BASIC]: 0,
  [SLASH_CATEGORY_MEDIA]: 10,
  [SLASH_CATEGORY_ADVANCED]: 20,
  [SLASH_CATEGORY_AI]: 30,
} as const;

export interface SlashItem {
  id: string;
  /** Set when the item maps to a real editor block command. */
  type: string | null;
  label: string;
  description: string;
  keywords: string[];
  /** Extra search text that is not shown in the row. */
  aliases?: string[];
  /** Markdown shortcut shown at the end of the row, such as `#` or `-`. */
  shortcut?: string;
  icon: BlockIcon;
  category: SlashCategoryId;
  /**
   * Translated label/description/keywords for the current messages. Without
   * it, `messages.slash.items[id]` is used, then the item's own text.
   */
  localize?: (messages: Messages) => SlashItemText;
  disabled?: boolean;
  /** Whether the item applies at the current selection; the menu leaves it out when this returns false. */
  isAvailable?: (editor: Editor) => boolean;
  command: (editor: Editor, range: { from: number; to: number }) => void;
}

export interface SlashCategory {
  id: SlashCategoryId;
  title: string;
  /** Lower numbers appear first. Omitted categories keep their relative order after numbered ones. */
  order?: number;
  items: SlashItem[];
  /** Drop these item ids from the merged category, including ones added earlier. */
  remove?: readonly string[];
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

  const { selection } = editor.state;
  // At the start of the document the insert already selects the new block.
  if (selection instanceof NodeSelection && selection.node.type.name === type) return;
  // Otherwise the caret sits just after it. At position 0 there is nothing
  // before it, and nodeAt(-1) would throw.
  const pos = selection.from - 1;
  if (pos >= 0 && editor.state.doc.nodeAt(pos)?.type.name === type) {
    editor.commands.setNodeSelection(pos);
  }
}

const blockCommands: Record<CoreBlockType, SlashItem["command"]> = {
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
  heading5: (editor, range) =>
    editor
      .chain()
      .focus()
      .deleteRange(range)
      .setNode("heading", { level: 5 })
      .run(),
  heading6: (editor, range) =>
    editor
      .chain()
      .focus()
      .deleteRange(range)
      .setNode("heading", { level: 6 })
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
  callout: (editor, range) => wrapCurrentBlock(editor, range, "callout", { emoji: "💡", color: "yellow" }),
  toggle: (editor, range) => wrapCurrentBlock(editor, range, "toggle", { open: true }),
};

function wrapCurrentBlock(
  editor: Editor,
  range: { from: number; to: number },
  type: string,
  attrs: Record<string, unknown>,
) {
  editor.chain().focus().deleteRange(range).run();
  const block = getTopLevelBlockAt(editor.view, editor.state.selection.from);
  if (!block) return;
  editor
    .chain()
    .insertContentAt(
      { from: block.pos, to: block.end },
      { type, attrs, content: [block.node.toJSON()] },
    )
    .run();
}

const SLASH_SHORTCUTS: Partial<Record<CoreBlockType, string>> = {
  heading1: "#",
  heading2: "##",
  heading3: "###",
  heading4: "####",
  heading5: "#####",
  heading6: "######",
  bulletList: "-",
  orderedList: "1.",
  blockquote: ">",
  codeBlock: "```",
  taskList: "[]",
  horizontalRule: "---",
};

export function blockItem(
  type: CoreBlockType,
  icon: BlockIcon,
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
    shortcut: SLASH_SHORTCUTS[type],
    icon,
    category,
    command: blockCommands[type],
    isAvailable: (editor) => coreBlockAvailable(editor, type),
  };
}

const EXTRA_HEADING_LEVELS = new Set([4, 5, 6]);

/**
 * Adds slash items for heading levels 4–6. The built-in catalog stays at
 * H1–H3 so the default menu does not change; pass the extra levels from
 * `core.heading`.
 */
export function withHeadingLevels(
  categories: readonly SlashCategory[],
  levels: readonly number[],
): SlashCategory[] {
  const extras = levels.flatMap((level) => {
    const id = `heading${level}` as CoreBlockType;
    if (!EXTRA_HEADING_LEVELS.has(level) || !BLOCK_TYPE_META[id]) return [];
    return [blockItem(id, id, SLASH_CATEGORY_BASIC)];
  });
  if (!extras.length) return categories.map((category) => ({ ...category }));
  return categories.map((category) => {
    if (category.id !== SLASH_CATEGORY_BASIC) return category;
    const items = [...category.items];
    const insertAt = items.findIndex((item) => item.id === "bulletList");
    items.splice(insertAt < 0 ? items.length : insertAt, 0, ...extras);
    return { ...category, items };
  });
}

/** Core slash menu catalog — just the always-available basic blocks. Addons contribute their own categories. */
export const CORE_SLASH_CATEGORIES: SlashCategory[] = [
  {
    id: SLASH_CATEGORY_BASIC,
    title: "Basic",
    order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_BASIC],
    items: [
      blockItem("paragraph", "paragraph", SLASH_CATEGORY_BASIC),
      blockItem("heading1", "heading1", SLASH_CATEGORY_BASIC),
      blockItem("heading2", "heading2", SLASH_CATEGORY_BASIC),
      blockItem("heading3", "heading3", SLASH_CATEGORY_BASIC),
      blockItem("bulletList", "bulletList", SLASH_CATEGORY_BASIC, { label: "Bullet list" }),
      blockItem("orderedList", "orderedList", SLASH_CATEGORY_BASIC, {
        label: "Numbered list",
      }),
      blockItem("blockquote", "blockquote", SLASH_CATEGORY_BASIC, { label: "Quote" }),
      blockItem("codeBlock", "codeBlock", SLASH_CATEGORY_BASIC, { label: "Code" }),
      blockItem("callout", "callout", SLASH_CATEGORY_BASIC),
      blockItem("toggle", "toggle", SLASH_CATEGORY_BASIC),
      blockItem("taskList", "taskList", SLASH_CATEGORY_BASIC, { label: "To-do list" }),
      blockItem("horizontalRule", "horizontalRule", SLASH_CATEGORY_BASIC, { label: "Separator" }),
    ],
  },
];

function mergeSlashItems(base: readonly SlashItem[], incoming: readonly SlashItem[], remove: readonly string[] = []): SlashItem[] {
  const items = [...base];
  const indexById = new Map(items.map((item, index) => [item.id, index]));

  for (const item of incoming) {
    const index = indexById.get(item.id);
    if (index === undefined) {
      indexById.set(item.id, items.length);
      items.push(item);
    } else {
      items[index] = item;
    }
  }

  if (remove.length === 0) return items;
  const drop = new Set(remove);
  return items.filter((item) => !drop.has(item.id));
}

/**
 * Combines category lists by `id`. Items with the same id are replaced in
 * place; `remove` drops those item ids. Categories are sorted by `order`,
 * then by the order they were first seen.
 */
export function mergeSlashCategories(
  categoryLists: SlashCategory[][],
): SlashCategory[] {
  const byId = new Map<SlashCategoryId, { category: SlashCategory; seen: number }>();
  let seen = 0;

  for (const categories of categoryLists) {
    for (const category of categories) {
      const existing = byId.get(category.id);
      if (!existing) {
        byId.set(category.id, {
          seen,
          category: {
            ...category,
            items: mergeSlashItems([], category.items, category.remove),
          },
        });
        seen += 1;
        continue;
      }
      existing.category = {
        ...existing.category,
        order: category.order ?? existing.category.order,
        items: mergeSlashItems(existing.category.items, category.items, category.remove),
      };
    }
  }

  return [...byId.values()]
    .sort((a, b) => {
      const aOrder = a.category.order ?? Number.POSITIVE_INFINITY;
      const bOrder = b.category.order ?? Number.POSITIVE_INFINITY;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return a.seen - b.seen;
    })
    .map((entry) => entry.category);
}

export interface SlashItemText {
  label?: string;
  description?: string;
  /** Searched along with the item's own keywords. */
  keywords?: string[];
}

/** Categories with titles, labels and descriptions from `messages`. */
/** Categories without the items that don't apply at the editor's selection (`isAvailable`), and without empty categories. */
export function availableSlashCategories(categories: readonly SlashCategory[], editor: Editor): SlashCategory[] {
  return categories
    .map((category) => ({ ...category, items: category.items.filter((item) => item.isAvailable?.(editor) ?? true) }))
    .filter((category) => category.items.length > 0);
}

export function localizeSlashCategories(categories: readonly SlashCategory[], messages: Messages): SlashCategory[] {
  return categories.map((category) => ({
    ...category,
    title: messages.slash.categories[category.id] ?? category.title,
    items: category.items.map((item) => {
      const text = item.localize?.(messages) ?? messages.slash.items[item.id] ?? {};
      return {
        ...item,
        label: text.label ?? item.label,
        description: text.description ?? item.description,
        keywords: text.keywords ? [...item.keywords, ...text.keywords] : item.keywords,
      };
    }),
  }));
}

/** Lowercase, with accents removed ("Résumé" → "resume"), for matching. */
export function normalizeSearchText(value: string): string {
  return value.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase();
}

function slashFields(item: SlashItem): string[] {
  return [item.label, item.description, item.id, ...item.keywords, ...(item.aliases ?? [])];
}

export function filterSlashCategories(
  categories: SlashCategory[],
  query: string,
): SlashCategory[] {
  const q = normalizeSearchText(query.trim());
  if (!q) return categories;

  const scored = categories.map((category) => ({
    category,
    rows: category.items.map((item, index) => ({ item, index, score: slashFieldScore(slashFields(item), q) })),
  }));
  const strong = scored.some((entry) => entry.rows.some((row) => row.score >= 200));
  return scored
    .map(({ category, rows }) => ({
      ...category,
      items: rankByScore(
        rows.filter((row) => row.score > 0 && (!strong || row.score >= 200)).map((row) => row.item),
        q,
        slashFields,
      ),
    }))
    .filter((category) => category.items.length > 0);
}

/** Flat filtered list — used for keyboard selection indices. */
export function filterSlashItems(
  categories: SlashCategory[],
  query: string,
): SlashItem[] {
  return filterSlashCategories(categories, query).flatMap((category) => category.items);
}
