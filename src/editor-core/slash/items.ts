import type { Editor } from "@tiptap/core";
import type { LucideIcon } from "lucide-react";
import {
  AudioLines,
  Code2,
  File,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Link2,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Pilcrow,
  Quote,
  Table,
  Video,
} from "lucide-react";
import type { BlockType } from "@/editor-core/schema/types";
import { BLOCK_TYPE_META } from "@/editor-core/schema/types";

export type SlashCategoryId = "basic" | "media" | "advanced";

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

const noop: SlashItem["command"] = () => undefined;

function insertMediaBlock(
  editor: Editor,
  range: { from: number; to: number },
  type: "image" | "videoBlock" | "audioBlock",
) {
  const nodeType = editor.schema.nodes[type];
  if (!nodeType) return;

  editor
    .chain()
    .focus()
    .deleteRange(range)
    .insertContent(nodeType.create({ src: null }))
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
  image: (editor, range) => insertMediaBlock(editor, range, "image"),
  video: (editor, range) => insertMediaBlock(editor, range, "videoBlock"),
  audio: (editor, range) => insertMediaBlock(editor, range, "audioBlock"),
  table: (editor, range) => {
    editor
      .chain()
      .focus()
      .deleteRange(range)
      .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
      .run();
  },
};

function blockItem(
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

function soonItem(
  id: string,
  label: string,
  description: string,
  icon: LucideIcon,
  category: SlashCategoryId,
  keywords: string[],
): SlashItem {
  return {
    id,
    type: null,
    label,
    description,
    keywords,
    icon,
    category,
    disabled: true,
    command: noop,
  };
}

/** Slash menu catalog, grouped like Notion / the demo menu spec. */
export const SLASH_CATEGORIES: SlashCategory[] = [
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
      soonItem(
        "link",
        "Link",
        "Coming soon — use the selection toolbar",
        Link2,
        "basic",
        ["link", "url", "anchor", "basic"],
      ),
    ],
  },
  {
    id: "media",
    title: "Media",
    items: [
      blockItem("image", ImageIcon, "media"),
      blockItem("video", Video, "media"),
      blockItem("audio", AudioLines, "media"),
      soonItem("file", "File", "Coming soon", File, "media", [
        "file",
        "attachment",
        "upload",
        "media",
      ]),
    ],
  },
  {
    id: "advanced",
    title: "Advanced",
    items: [
      blockItem("table", Table, "advanced"),
    ],
  },
];

export const SLASH_ITEMS: SlashItem[] = SLASH_CATEGORIES.flatMap(
  (category) => category.items,
);

function matchesQuery(item: SlashItem, query: string) {
  return (
    item.label.toLowerCase().includes(query) ||
    item.description.toLowerCase().includes(query) ||
    item.keywords.some((keyword) => keyword.includes(query)) ||
    item.id.toLowerCase().includes(query)
  );
}

/** Returns categories with only matching items (empty categories dropped). */
export function filterSlashCategories(query: string): SlashCategory[] {
  const q = query.trim().toLowerCase();
  if (!q) return SLASH_CATEGORIES;

  return SLASH_CATEGORIES.map((category) => ({
    ...category,
    items: category.items.filter((item) => matchesQuery(item, q)),
  })).filter((category) => category.items.length > 0);
}

/** Flat filtered list — used for keyboard selection indices. */
export function filterSlashItems(query: string): SlashItem[] {
  return filterSlashCategories(query).flatMap((category) => category.items);
}
