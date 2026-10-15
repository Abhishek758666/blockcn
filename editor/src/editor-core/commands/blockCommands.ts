import type { Editor, JSONContent } from "@tiptap/core";
import { announceDeleted, announceTurnedInto } from "../a11y/announce";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import type { LucideIcon } from "lucide-react";
import {
  ChevronRight,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Lightbulb,
  List,
  ListOrdered,
  ListTodo,
  Pilcrow,
  Quote,
} from "lucide-react";
import { clearBlockId } from "../schema/blockId";
import { coreBlockAvailable } from "../schema/coreAvailability";
import { BLOCK_TYPE_META, type CoreBlockType } from "../schema/types";

export interface TopLevelBlock {
  node: PMNode;
  /** Position immediately before the block's opening tag. */
  pos: number;
  /** Position immediately after the block's closing tag. */
  end: number;
}

/** Resolves the top-level block (direct child of the doc) containing `pos`, regardless of nesting depth. */
export function getTopLevelBlockAt(view: EditorView, pos: number): TopLevelBlock | null {
  if (pos < 0 || pos > view.state.doc.content.size) return null;
  const $pos = view.state.doc.resolve(pos);
  if ($pos.depth < 1) return null;
  const blockPos = $pos.before(1);
  const node = $pos.node(1);
  return { node, pos: blockPos, end: blockPos + node.nodeSize };
}

export function insertParagraphAfter(editor: Editor, block: TopLevelBlock) {
  editor
    .chain()
    .focus()
    .insertContentAt(block.end, { type: "paragraph" })
    .setTextSelection(block.end + 1)
    .run();
}

export function deleteBlock(editor: Editor, block: TopLevelBlock) {
  const removed = editor.chain().focus().deleteRange({ from: block.pos, to: block.end }).run();
  if (removed) announceDeleted(editor, 1);
}

export function duplicateBlock(editor: Editor, block: TopLevelBlock) {
  editor
    .chain()
    .focus()
    .insertContentAt(block.end, clearBlockId(block.node).toJSON())
    .run();
}

export interface TurnIntoItem {
  id: string;
  label: string;
  icon: LucideIcon;
  isActive: (editor: Editor) => boolean;
  /**
   * Whether `apply` can turn this block into the item without losing content.
   * Menus hide items that return false. Omit for "always".
   */
  canApply?: (editor: Editor, block: TopLevelBlock) => boolean;
  apply: (editor: Editor, block: TopLevelBlock) => void;
}

function activeTopLevel(editor: Editor, name: string, attrs?: Record<string, unknown>) {
  const { $from } = editor.state.selection;
  if ($from.depth < 1) return false;
  const node = $from.node(1);
  if (node.type.name !== name) return false;
  if (!attrs) return true;
  return Object.entries(attrs).every(([key, value]) => node.attrs[key] === value);
}

/** Blocks the core text items can convert: textblocks, lists, and quote/callout/toggle containers. */
const CONVERTIBLE_CONTAINERS = new Set(["bulletList", "orderedList", "taskList", "blockquote", "callout", "toggle"]);

/** Nodes that only wrap text: converting them to a text type keeps everything. */
const TEXT_WRAPPERS = new Set([...CONVERTIBLE_CONTAINERS, "listItem", "taskItem"]);

/** Whether every block inside `node` is a textblock or a wrapper of textblocks (no images, tables, math, …). */
function holdsOnlyText(node: PMNode): boolean {
  let ok = true;
  node.descendants((child) => {
    if (!ok || child.isTextblock) return false;
    if (!TEXT_WRAPPERS.has(child.type.name)) ok = false;
    return ok;
  });
  return ok;
}

/**
 * Textblocks, and lists/quotes/callouts/toggles that hold only text. A
 * container with an image, table, math block or other non-text block can't
 * become text without losing it, so it isn't offered.
 */
export function canConvertText(_editor: Editor, block: TopLevelBlock): boolean {
  if (block.node.isTextblock) return true;
  return CONVERTIBLE_CONTAINERS.has(block.node.type.name) && holdsOnlyText(block.node);
}

const LIST_TYPES = new Set(["bulletList", "orderedList", "taskList"]);

/** The textblocks inside a block, in order (list items, nested lists and containers flattened). */
function textblocksOf(node: PMNode): PMNode[] {
  if (node.isTextblock) return [node];
  const out: PMNode[] = [];
  node.descendants((child) => {
    if (child.isTextblock) {
      out.push(child);
      return false;
    }
    return !child.isAtom;
  });
  return out;
}

/** A textblock's inline content as JSON; a code block's becomes plain text. */
function inlineOf(node: PMNode): JSONContent[] | undefined {
  if (node.type.name === "codeBlock") return node.textContent ? [{ type: "text", text: node.textContent }] : undefined;
  return node.content.size ? (node.content.toJSON() as JSONContent[]) : undefined;
}

const HEADING_TARGETS: Partial<Record<string, number>> = {
  heading1: 1,
  heading2: 2,
  heading3: 3,
  heading4: 4,
  heading5: 5,
  heading6: 6,
};

/**
 * Converting a list or a quote/callout/toggle to a text type lifts its text
 * out instead of converting only the first line inside it: a list turns every
 * item into the target; a container's first block becomes the target (a
 * heading) and the rest follow as paragraphs. Null when `id` isn't a text type.
 */
function flattenInto(id: string, node: PMNode): JSONContent[] | null {
  const leaves = textblocksOf(node);
  if (!leaves.length) return null;
  if (id === "paragraph") return leaves.map((leaf) => ({ type: "paragraph", content: inlineOf(leaf) }));
  if (id === "codeBlock") {
    const code = leaves.map((leaf) => leaf.textContent).join("\n");
    return [{ type: "codeBlock", content: code ? [{ type: "text", text: code }] : undefined }];
  }
  const level = HEADING_TARGETS[id];
  if (!level) return null;
  const everyItem = LIST_TYPES.has(node.type.name);
  return leaves.map((leaf, index) =>
    everyItem || index === 0
      ? { type: "heading", attrs: { level }, content: inlineOf(leaf) }
      : { type: "paragraph", content: inlineOf(leaf) },
  );
}

function textTurnInto(
  id: CoreBlockType,
  icon: LucideIcon,
  isActive: (editor: Editor) => boolean,
  run: (editor: Editor) => void,
): TurnIntoItem {
  return {
    id,
    label: BLOCK_TYPE_META[id].label,
    icon,
    isActive,
    canApply(editor, block) {
      if (!coreBlockAvailable(editor, id)) return false;
      return canConvertText(editor, block);
    },
    apply(editor, block) {
      if (!canConvertText(editor, block)) return;
      if (!block.node.isTextblock) {
        const flattened = flattenInto(id, block.node);
        if (flattened) {
          editor.chain().focus().insertContentAt({ from: block.pos, to: block.end }, flattened).run();
          return;
        }
      }
      editor.chain().focus().setTextSelection(block.pos + 1).run();
      run(editor);
    },
  };
}

/** Built-in "Turn into" actions. Pass extras to `SideMenu` to add or replace by id. */
export const CORE_TURN_INTO_ITEMS: TurnIntoItem[] = [
  textTurnInto("paragraph", Pilcrow, (editor) => activeTopLevel(editor, "paragraph"), (editor) =>
    editor.chain().setParagraph().run(),
  ),
  textTurnInto("heading1", Heading1, (editor) => activeTopLevel(editor, "heading", { level: 1 }), (editor) =>
    editor.chain().setNode("heading", { level: 1 }).run(),
  ),
  textTurnInto("heading2", Heading2, (editor) => activeTopLevel(editor, "heading", { level: 2 }), (editor) =>
    editor.chain().setNode("heading", { level: 2 }).run(),
  ),
  textTurnInto("heading3", Heading3, (editor) => activeTopLevel(editor, "heading", { level: 3 }), (editor) =>
    editor.chain().setNode("heading", { level: 3 }).run(),
  ),
  textTurnInto("bulletList", List, (editor) => activeTopLevel(editor, "bulletList"), (editor) =>
    editor.chain().toggleBulletList().run(),
  ),
  textTurnInto("orderedList", ListOrdered, (editor) => activeTopLevel(editor, "orderedList"), (editor) =>
    editor.chain().toggleOrderedList().run(),
  ),
  textTurnInto("taskList", ListTodo, (editor) => activeTopLevel(editor, "taskList"), (editor) =>
    editor.chain().toggleTaskList().run(),
  ),
  textTurnInto("blockquote", Quote, (editor) => activeTopLevel(editor, "blockquote"), (editor) =>
    editor.chain().toggleBlockquote().run(),
  ),
  textTurnInto("codeBlock", Code2, (editor) => activeTopLevel(editor, "codeBlock"), (editor) =>
    editor.chain().toggleCodeBlock().run(),
  ),
  containerTurnInto("callout", Lightbulb, { emoji: "💡", color: "yellow" }),
  containerTurnInto("toggle", ChevronRight, { open: true }),
];

function containerTurnInto(
  id: "callout" | "toggle",
  icon: LucideIcon,
  attrs: Record<string, unknown>,
): TurnIntoItem {
  return {
    id,
    label: BLOCK_TYPE_META[id].label,
    icon,
    isActive: (editor) => activeTopLevel(editor, id),
    canApply: (editor) => coreBlockAvailable(editor, id),
    apply(editor, block) {
      if (block.node.type.name === id) {
        const inner = block.node.content.size > 0 ? block.node.content.toJSON() : [{ type: "paragraph" }];
        editor.chain().focus().insertContentAt({ from: block.pos, to: block.end }, inner).run();
        return;
      }
      editor
        .chain()
        .focus()
        .insertContentAt(
          { from: block.pos, to: block.end },
          { type: id, attrs, content: [block.node.toJSON()] },
        )
        .run();
    },
  };
}

/** Ids of `CORE_TURN_INTO_ITEMS`, in menu order. */
export const TURN_INTO_TYPES: string[] = CORE_TURN_INTO_ITEMS.map((item) => item.id);

const EXTRA_HEADING_ICONS: Partial<Record<number, LucideIcon>> = {
  4: Heading4,
  5: Heading5,
  6: Heading6,
};

/** Turn into entries for heading levels the built-in list does not include. */
export function extraHeadingTurnInto(levels: readonly number[]): TurnIntoItem[] {
  return levels.flatMap((level) => {
    const icon = EXTRA_HEADING_ICONS[level];
    const id = `heading${level}` as CoreBlockType;
    if (!icon || !BLOCK_TYPE_META[id]) return [];
    return [
      textTurnInto(
        id,
        icon,
        (editor) => activeTopLevel(editor, "heading", { level }),
        (editor) => {
          editor.chain().setNode("heading", { level }).run();
        },
      ),
    ];
  });
}

/**
 * Later items with the same id replace earlier ones and keep their position.
 * New ids are appended.
 */
export function mergeTurnIntoItems(
  base: readonly TurnIntoItem[],
  extra: readonly TurnIntoItem[] = [],
): TurnIntoItem[] {
  const items: TurnIntoItem[] = [];
  const indexById = new Map<string, number>();
  for (const item of [...base, ...extra]) {
    const index = indexById.get(item.id);
    if (index === undefined) {
      indexById.set(item.id, items.length);
      items.push(item);
    } else {
      items[index] = item;
    }
  }
  return items;
}

export function turnBlockInto(editor: Editor, block: TopLevelBlock, type: string) {
  const item = CORE_TURN_INTO_ITEMS.find((entry) => entry.id === type);
  if (!item) return;
  item.apply(editor, block);
  announceTurnedInto(editor, type);
}
