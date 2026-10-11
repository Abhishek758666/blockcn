import { Extension } from "@tiptap/core";
import { TextSelection, type Transaction } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { mergeTurnIntoItems, type TopLevelBlock, type TurnIntoItem } from "./blockCommands";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    editorCommands: {
      moveBlockUp: () => ReturnType;
      moveBlockDown: () => ReturnType;
      duplicateCurrentBlock: () => ReturnType;
      openLinkPopover: () => ReturnType;
      openBlockMenu: () => ReturnType;
      registerTurnInto: (items: readonly TurnIntoItem[]) => ReturnType;
    };
  }

  interface Storage {
    editorCommands: {
      linkPopover: number;
      blockMenuRequest: number;
      turnInto: TurnIntoItem[];
    };
  }
}

export function moveBlock(editor: Editor, direction: "up" | "down"): boolean {
  return direction === "up" ? editor.commands.moveBlockUp() : editor.commands.moveBlockDown();
}

function shiftBlock(tr: Transaction, direction: "up" | "down"): boolean {
  const $pos = tr.doc.resolve(tr.selection.from);
  if ($pos.depth < 1) return false;
  const pos = $pos.before(1);
  const node = $pos.node(1);
  const end = pos + node.nodeSize;

  if (direction === "up") {
    const previous = tr.doc.resolve(pos).nodeBefore;
    if (!previous) return false;
    const insertAt = pos - previous.nodeSize;
    tr.delete(pos, end).insert(insertAt, node);
    placeCursor(tr, insertAt + 1);
    return true;
  }

  const following = tr.doc.resolve(end).nodeAfter;
  if (!following) return false;
  const target = end + following.nodeSize;
  tr.delete(pos, end);
  const insertAt = tr.mapping.map(target);
  tr.insert(insertAt, node);
  placeCursor(tr, insertAt + 1);
  return true;
}

function placeCursor(tr: Transaction, pos: number) {
  const clamped = Math.max(1, Math.min(pos, tr.doc.content.size));
  tr.setSelection(TextSelection.near(tr.doc.resolve(clamped)));
}

export function insertParagraphAndOpenSlash(editor: Editor, block: TopLevelBlock) {
  const at = block.end;
  editor
    .chain()
    .focus()
    .insertContentAt(at, { type: "paragraph", content: [{ type: "text", text: "/" }] })
    .setTextSelection(at + 2)
    .run();
}

export const EditorCommands = Extension.create({
  name: "editorCommands",

  addStorage() {
    return { linkPopover: 0, blockMenuRequest: 0, turnInto: [] };
  },

  addCommands() {
    return {
      moveBlockUp: () => ({ tr }) => shiftBlock(tr, "up"),
      moveBlockDown: () => ({ tr }) => shiftBlock(tr, "down"),
      duplicateCurrentBlock: () => ({ tr }) => {
        const $pos = tr.doc.resolve(tr.selection.from);
        if ($pos.depth < 1) return false;
        const pos = $pos.before(1);
        const node = $pos.node(1);
        tr.insert(pos + node.nodeSize, node);
        return true;
      },
      openLinkPopover: () => ({ editor }) => {
        editor.storage.editorCommands.linkPopover += 1;
        return true;
      },
      openBlockMenu: () => ({ editor }) => {
        editor.storage.editorCommands.blockMenuRequest += 1;
        return true;
      },
      registerTurnInto: (items) => ({ editor }) => {
        const storage = editor.storage.editorCommands;
        storage.turnInto = mergeTurnIntoItems(storage.turnInto, items);
        return true;
      },
    };
  },

  addKeyboardShortcuts() {
    return {
      "Mod-Shift-ArrowUp": () => this.editor.commands.moveBlockUp(),
      "Mod-Shift-ArrowDown": () => this.editor.commands.moveBlockDown(),
      "Mod-d": () => this.editor.commands.duplicateCurrentBlock(),
      "Mod-k": () => this.editor.commands.openLinkPopover(),
      "Mod-Shift-k": () =>
        this.editor.chain().unsetMark("link", { extendEmptyMarkRange: true }).setMeta("preventAutolink", true).run(),
      "Mod-/": () => this.editor.commands.openBlockMenu(),
    };
  },
});
