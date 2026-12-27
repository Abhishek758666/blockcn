import { Extension } from "@tiptap/core";
import type { Node as PMNode, Slice } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import type { Editor, JSONContent } from "@tiptap/core";
import { NOT_AN_EDIT_META } from "../changeMeta";
import type { SlashItem } from "../slash/items";

const REMOTE_SYNC_META = "y-sync$";

export interface BlockChange {
  id: string | null;
  type: string;
  pos: number;
  json: JSONContent;
}

export interface BlockMove extends BlockChange {
  from: number;
  to: number;
}

export interface PasteInfo {
  slice: Slice;
  text: string;
  html: string;
}

export interface DropInfo {
  slice: Slice;
  event: DragEvent;
  moved: boolean;
}

export interface BlockcnHookOptions {
  onBlockInsert?: (block: BlockChange) => void;
  onBlockDelete?: (block: BlockChange) => void;
  onBlockMove?: (block: BlockMove) => void;
  /** Return `false` to cancel the paste. */
  onPaste?: (info: PasteInfo) => false | void;
  transformPastedContent?: (slice: Slice) => Slice;
  /** Return `false` to cancel the drop. */
  onDrop?: (info: DropInfo) => false | void;
  /** Return `false` to keep the slash item from running. */
  onSlashSelect?: (item: SlashItem) => false | void;
  /** Also emit block events for y-sync transactions. `NOT_AN_EDIT_META` is always skipped. */
  includeRemote?: boolean;
}

function blockId(node: PMNode): string | null {
  const id = node.attrs.blockId;
  return typeof id === "string" && id ? id : null;
}

function describe(node: PMNode, pos: number): BlockChange {
  return { id: blockId(node), type: node.type.name, pos, json: node.toJSON() as JSONContent };
}

function topLevel(doc: PMNode): { pos: number; node: PMNode }[] {
  const blocks: { pos: number; node: PMNode }[] = [];
  doc.forEach((node, pos) => blocks.push({ pos, node }));
  return blocks;
}

/** Inserts, deletes, and moves of top-level blocks. A text edit inside a block is none of these. */
export function diffTopLevelBlocks(tr: { before: PMNode; doc: PMNode; mapping: { mapResult: (pos: number, assoc?: number) => { pos: number; deleted: boolean } } }): {
  inserted: BlockChange[];
  deleted: BlockChange[];
  moved: BlockMove[];
} {
  const before = topLevel(tr.before);
  const after = topLevel(tr.doc);
  const survived = new Set<number>();
  const removed: { pos: number; node: PMNode }[] = [];
  for (const block of before) {
    const mapped = tr.mapping.mapResult(block.pos, 1);
    const hit = mapped.deleted ? undefined : after.find((item) => item.pos === mapped.pos);
    if (!hit) removed.push(block);
    else survived.add(hit.pos);
  }
  const added = after.filter((block) => !survived.has(block.pos));
  const inserted: BlockChange[] = [];
  const deleted: BlockChange[] = [];
  const moved: BlockMove[] = [];
  for (const block of removed) {
    const match = added.findIndex((item) => item.node.eq(block.node));
    if (match >= 0) {
      const next = added.splice(match, 1)[0]!;
      moved.push({ ...describe(next.node, next.pos), from: block.pos, to: next.pos });
    } else deleted.push(describe(block.node, block.pos));
  }
  for (const block of added) inserted.push(describe(block.node, block.pos));
  return { inserted, deleted, moved };
}

/** Runs the slash item unless `onSlashSelect` returns false. */
export function acceptSlashItem(editor: Editor, item: SlashItem, run: () => void): boolean {
  if (editor.storage.blockcnHooks?.onSlashSelect?.(item) === false) return false;
  run();
  return true;
}

declare module "@tiptap/core" {
  interface Storage {
    blockcnHooks: BlockcnHookOptions;
  }
}

export const BlockcnHooks = Extension.create<BlockcnHookOptions>({
  name: "blockcnHooks",

  addOptions() {
    return { includeRemote: false };
  },

  addStorage() {
    return this.options;
  },

  onTransaction({ transaction }) {
    const hooks = this.options;
    if (!hooks.onBlockInsert && !hooks.onBlockDelete && !hooks.onBlockMove) return;
    if (!transaction.docChanged || transaction.getMeta(NOT_AN_EDIT_META)) return;
    if (!hooks.includeRemote && transaction.getMeta(REMOTE_SYNC_META)) return;
    const diff = diffTopLevelBlocks(transaction);
    if (hooks.onBlockInsert) for (const block of diff.inserted) hooks.onBlockInsert(block);
    if (hooks.onBlockDelete) for (const block of diff.deleted) hooks.onBlockDelete(block);
    if (hooks.onBlockMove) for (const block of diff.moved) hooks.onBlockMove(block);
  },

  addProseMirrorPlugins() {
    const hooks = this.options;
    if (!hooks.onPaste && !hooks.transformPastedContent && !hooks.onDrop) return [];
    return [
      new Plugin({
        props: {
          handlePaste: (_view, event, slice) => {
            if (!hooks.onPaste) return false;
            const data = event.clipboardData;
            const decision = hooks.onPaste({
              slice,
              text: data?.getData("text/plain") ?? "",
              html: data?.getData("text/html") ?? "",
            });
            return decision === false;
          },
          transformPasted: (slice) => hooks.transformPastedContent?.(slice) ?? slice,
          handleDrop: (_view, event, slice, moved) => {
            if (!hooks.onDrop) return false;
            return hooks.onDrop({ slice, event, moved: Boolean(moved) }) === false;
          },
        },
      }),
    ];
  },
});
