import { Extension, getMarkRange } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { NodeSelection, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { stampAnnouncement } from "../a11y/announce";
import { getMessages } from "../i18n/I18n";
import { mergeTurnIntoItems, type TopLevelBlock, type TurnIntoItem } from "./blockCommands";
import { bindShortcuts, resolveShortcuts, type ResolvedShortcuts } from "./shortcuts";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    editorCommands: {
      moveBlockUp: () => ReturnType;
      moveBlockDown: () => ReturnType;
      duplicateCurrentBlock: () => ReturnType;
      openLinkPopover: () => ReturnType;
      openBlockMenu: () => ReturnType;
      /** Moves focus into the formatting toolbar (Alt+F10) when it is showing. */
      focusToolbar: () => ReturnType;
      registerTurnInto: (items: readonly TurnIntoItem[]) => ReturnType;
    };
  }

  interface Storage {
    editorCommands: {
      linkPopover: number;
      blockMenuRequest: number;
      toolbarFocusRequest: number;
      turnInto: TurnIntoItem[];
      shortcuts: ResolvedShortcuts;
    };
  }
}

/**
 * The top-level block the selection is in. A NodeSelection of a top-level
 * block (an image, math, a table of contents, …) sits at depth 0, so it is
 * resolved from the selected node itself.
 */
function selectedTopLevel(tr: Transaction): { pos: number; node: PMNode; selected: boolean } | null {
  const { selection } = tr;
  if (selection instanceof NodeSelection && selection.$from.depth === 0) {
    return { pos: selection.from, node: selection.node, selected: true };
  }
  const $pos = tr.doc.resolve(selection.from);
  if ($pos.depth < 1) return null;
  return { pos: $pos.before(1), node: $pos.node(1), selected: false };
}

function shiftBlock(tr: Transaction, direction: "up" | "down"): boolean {
  const block = selectedTopLevel(tr);
  if (!block) return false;
  const { pos, node, selected } = block;
  const end = pos + node.nodeSize;
  // Keep a selected block selected after it moves; otherwise place the caret in it.
  const reselect = (at: number) =>
    selected ? tr.setSelection(NodeSelection.create(tr.doc, at)) : placeCursor(tr, at + 1);

  if (direction === "up") {
    const previous = tr.doc.resolve(pos).nodeBefore;
    if (!previous) return false;
    const insertAt = pos - previous.nodeSize;
    tr.delete(pos, end).insert(insertAt, node);
    reselect(insertAt);
    return true;
  }

  const following = tr.doc.resolve(end).nodeAfter;
  if (!following) return false;
  const target = end + following.nodeSize;
  tr.delete(pos, end);
  const insertAt = tr.mapping.map(target);
  tr.insert(insertAt, node);
  reselect(insertAt);
  return true;
}

function placeCursor(tr: Transaction, pos: number) {
  const clamped = Math.max(1, Math.min(pos, tr.doc.content.size));
  tr.setSelection(TextSelection.near(tr.doc.resolve(clamped)));
}

const WORD_CHAR = /[\p{L}\p{N}_'’-]/u;

/**
 * What Mod-K links when nothing is selected: the link the caret is in, else
 * the word around the caret. Null on whitespace or an empty line.
 */
export function linkTargetAt(state: EditorState): { from: number; to: number } | null {
  const { $from } = state.selection;
  const link = state.schema.marks.link;
  if (link) {
    const range = getMarkRange($from, link);
    if (range) return range;
  }
  if (!$from.parent.isTextblock) return null;
  const text = $from.parent.textBetween(0, $from.parent.content.size, undefined, "\ufffc");
  let start = $from.parentOffset;
  let end = $from.parentOffset;
  while (start > 0 && WORD_CHAR.test(text[start - 1]!)) start -= 1;
  while (end < text.length && WORD_CHAR.test(text[end]!)) end += 1;
  if (start === end) return null;
  const base = $from.start();
  return { from: base + start, to: base + end };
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

export const EditorCommands = Extension.create<{ shortcuts: ResolvedShortcuts }>({
  name: "editorCommands",

  addOptions() {
    return { shortcuts: resolveShortcuts() };
  },

  addStorage() {
    return {
      linkPopover: 0,
      blockMenuRequest: 0,
      toolbarFocusRequest: 0,
      turnInto: [] as TurnIntoItem[],
      shortcuts: this.options.shortcuts,
    };
  },

  addCommands() {
    return {
      moveBlockUp: () => ({ tr, editor }) => {
        if (!shiftBlock(tr, "up")) return false;
        stampAnnouncement(tr, getMessages(editor).announcements.movedUp);
        return true;
      },
      moveBlockDown: () => ({ tr, editor }) => {
        if (!shiftBlock(tr, "down")) return false;
        stampAnnouncement(tr, getMessages(editor).announcements.movedDown);
        return true;
      },
      duplicateCurrentBlock: () => ({ tr }) => {
        const block = selectedTopLevel(tr);
        if (!block) return false;
        tr.insert(block.pos + block.node.nodeSize, block.node);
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
      focusToolbar: () => ({ editor }) => {
        // The toolbar only shows for a text selection.
        if (editor.state.selection.empty) return false;
        editor.storage.editorCommands.toolbarFocusRequest += 1;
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
    return bindShortcuts(this.options.shortcuts, {
      moveBlockUp: () => this.editor.commands.moveBlockUp(),
      moveBlockDown: () => this.editor.commands.moveBlockDown(),
      duplicateBlock: () => this.editor.commands.duplicateCurrentBlock(),
      // With a collapsed caret, link the word (or edit the link) under it; on
      // whitespace or an empty line, let the key through rather than swallow it.
      link: () => {
        const { state } = this.editor;
        if (state.selection.empty) {
          const target = linkTargetAt(state);
          if (!target) return false;
          this.editor.commands.setTextSelection(target);
        }
        return this.editor.commands.openLinkPopover();
      },
      unlink: () =>
        this.editor.chain().unsetMark("link", { extendEmptyMarkRange: true }).setMeta("preventAutolink", true).run(),
      openBlockMenu: () => this.editor.commands.openBlockMenu(),
      focusToolbar: () => this.editor.commands.focusToolbar(),
    });
  },
});
