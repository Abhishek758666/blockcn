import { Extension, type Editor, type JSONContent } from "@tiptap/core";
import { NodeRangeSelection, isNodeRangeSelection } from "@tiptap/extension-node-range";
import { baseKeymap } from "@tiptap/pm/commands";
import { Fragment, type Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import {
  canConvertText,
  getTopLevelBlockAt,
  type TopLevelBlock,
} from "../commands/blockCommands";
import { stampAnnouncement } from "../a11y/announce";
import { getMessages } from "../i18n/I18n";
import { format } from "../i18n/messages";
import { clearBlockId } from "../schema/blockId";
import { coreBlockAvailable } from "../schema/coreAvailability";
import { bindShortcuts, resolveShortcuts, shortcutKeys, type ResolvedShortcuts } from "../commands/shortcuts";

const key = new PluginKey("blockcnMultiBlock");

// A node-range selection is marked invisible, so the editor clears the
// browser highlight and Ctrl+A (one block, then the whole document) shows
// no selection color. Leave it visible so the browser paints its own.
NodeRangeSelection.prototype.visible = true;

/** Top-level blocks covered by a node-range selection, in document order. */
export function selectedTopLevelBlocks(state: EditorState): TopLevelBlock[] {
  const { selection } = state;
  if (!isNodeRangeSelection(selection) || (selection.depth != null && selection.depth !== 0)) return [];
  const blocks: TopLevelBlock[] = [];
  state.doc.forEach((node, offset) => {
    const pos = offset;
    const end = pos + node.nodeSize;
    if (end > selection.from && pos < selection.to) blocks.push({ node, pos, end });
  });
  return blocks;
}

export function blockSelection(doc: PMNode, from: number, to: number): NodeRangeSelection {
  const head = Math.min(doc.content.size, Math.max(from + 1, to));
  return NodeRangeSelection.create(doc, Math.max(0, from), head, 0);
}

function currentBlock(state: EditorState): TopLevelBlock | null {
  const pos = Math.min(state.selection.from, state.doc.content.size);
  if (state.doc.childCount === 0) return null;
  const $pos = state.doc.resolve(Math.max(1, pos));
  if ($pos.depth < 1) {
    const node = state.doc.firstChild;
    if (!node) return null;
    return { node, pos: 0, end: node.nodeSize };
  }
  const blockPos = $pos.before(1);
  const node = $pos.node(1);
  return { node, pos: blockPos, end: blockPos + node.nodeSize };
}

/** The blocks a side-menu action should change: the node-range set, or the hovered block. */
export function blocksForMenu(state: EditorState, hovered: TopLevelBlock | null): TopLevelBlock[] {
  const selected = selectedTopLevelBlocks(state);
  if (selected.length) return selected;
  return hovered ? [hovered] : [];
}

function selectCurrent(state: EditorState): Transaction | null {
  const block = currentBlock(state);
  if (!block) return null;
  return state.tr.setSelection(blockSelection(state.doc, block.pos, block.end));
}

function selectAllBlocks(state: EditorState): Transaction | null {
  if (state.doc.childCount === 0) return null;
  return state.tr.setSelection(blockSelection(state.doc, 0, state.doc.content.size));
}

/** First press selects the current block. The next press selects every block. */
export function widenBlockSelection(state: EditorState): Transaction | null {
  const selected = selectedTopLevelBlocks(state);
  if (selected.length > 0 && selected.length < state.doc.childCount) return selectAllBlocks(state);
  if (selected.length > 0) return null;
  return selectCurrent(state);
}

function atBlockEdge(state: EditorState, direction: 1 | -1): boolean {
  if (isNodeRangeSelection(state.selection)) return true;
  if (!state.selection.empty) return false;
  const block = currentBlock(state);
  if (!block) return false;
  const pos = state.selection.from;
  return direction > 0 ? pos >= block.end - 1 : pos <= block.pos + 1;
}

function extendBlockSelection(state: EditorState, direction: 1 | -1): Transaction | null {
  const { selection } = state;
  if (isNodeRangeSelection(selection) && (selection.depth == null || selection.depth === 0)) {
    const next = direction > 0 ? selection.extendForwards() : selection.extendBackwards();
    if (next.eq(selection)) return null;
    return state.tr.setSelection(next);
  }
  const block = currentBlock(state);
  if (!block) return null;
  let neighbor: TopLevelBlock | null = null;
  state.doc.forEach((node, offset) => {
    const pos = offset;
    const end = pos + node.nodeSize;
    if (direction > 0 && pos === block.end) neighbor = { node, pos, end };
    if (direction < 0 && end === block.pos) neighbor = { node, pos, end };
  });
  if (!neighbor) return state.tr.setSelection(blockSelection(state.doc, block.pos, block.end));
  const other = neighbor as TopLevelBlock;
  const from = direction > 0 ? block.pos : other.pos;
  const to = direction > 0 ? other.end : block.end;
  return state.tr.setSelection(blockSelection(state.doc, from, to));
}

function dispatch(view: EditorView, tr: Transaction | null): boolean {
  if (!tr) return false;
  view.dispatch(tr);
  return true;
}

function runDefaultShift(view: EditorView, name: "Shift-ArrowDown" | "Shift-ArrowUp"): boolean {
  const command = baseKeymap[name];
  if (!command) return false;
  return command(view.state, view.dispatch, view);
}

function textLeaves(node: PMNode): PMNode[] {
  if (node.isTextblock) return [node];
  const leaves: PMNode[] = [];
  node.descendants((child) => {
    if (child.isTextblock) {
      leaves.push(child);
      return false;
    }
    return !child.isAtom;
  });
  return leaves;
}

function inlineContent(node: PMNode): JSONContent[] | undefined {
  if (!node.content.size) return undefined;
  if (node.type.name === "codeBlock") return [{ type: "text", text: node.textContent }];
  return node.content.toJSON() as JSONContent[];
}

/** JSON that replaces `blocks` when they all turn into `id`. One list, not one list per block. */
export function contentForTurnInto(id: string, blocks: readonly TopLevelBlock[]): JSONContent[] | null {
  if (!blocks.length) return null;
  if (id === "bulletList" || id === "orderedList" || id === "taskList") {
    const item = id === "taskList" ? "taskItem" : "listItem";
    const items = blocks.flatMap((block) =>
      textLeaves(block.node).map((leaf) => ({
        type: item,
        ...(id === "taskList" ? { attrs: { checked: false } } : {}),
        content: [{ type: "paragraph", content: inlineContent(leaf) }],
      })),
    );
    return items.length ? [{ type: id, content: items }] : null;
  }
  if (id === "blockquote") {
    return [{ type: "blockquote", content: blocks.map((block) => block.node.toJSON()) }];
  }
  if (id === "callout") {
    return [
      {
        type: "callout",
        attrs: { emoji: "💡", color: "yellow" },
        content: blocks.map((block) => block.node.toJSON()),
      },
    ];
  }
  if (id === "toggle") {
    return [
      {
        type: "toggle",
        attrs: { open: true },
        content: blocks.map((block) => block.node.toJSON()),
      },
    ];
  }
  const level = id === "heading1" ? 1 : id === "heading2" ? 2 : id === "heading3" ? 3 : null;
  return blocks.flatMap((block) => {
    const leaves = textLeaves(block.node);
    if (!leaves.length) return [block.node.toJSON()];
    if (id === "codeBlock") {
      const code = leaves.map((leaf) => leaf.textContent).join("\n");
      return [{ type: "codeBlock", content: code ? [{ type: "text", text: code }] : undefined }];
    }
    if (id === "paragraph" || level) {
      return leaves.map((leaf) =>
        level
          ? { type: "heading", attrs: { level }, content: inlineContent(leaf) }
          : { type: "paragraph", content: inlineContent(leaf) },
      );
    }
    return [block.node.toJSON()];
  });
}

function replaceBlocks(editor: Editor, blocks: readonly TopLevelBlock[], content: JSONContent[]): boolean {
  const first = blocks[0];
  const last = blocks[blocks.length - 1];
  if (!first || !last) return false;
  return editor.chain().focus().insertContentAt({ from: first.pos, to: last.end }, content).run();
}

export function deleteSelectedBlocks(editor: Editor, hovered: TopLevelBlock | null = null): boolean {
  const blocks = blocksForMenu(editor.state, hovered);
  const first = blocks[0];
  const last = blocks[blocks.length - 1];
  if (!first || !last) return false;
  const tr = editor.state.tr.delete(first.pos, last.end);
  if (tr.doc.childCount === 0 && editor.schema.nodes.paragraph) {
    tr.insert(0, editor.schema.nodes.paragraph.create());
  }
  const messages = getMessages(editor).announcements;
  stampAnnouncement(
    tr,
    blocks.length > 1 ? format(messages.deletedMany, { count: blocks.length }) : messages.deleted,
  );
  const pos = Math.min(1, tr.doc.content.size);
  const $pos = tr.doc.resolve(Math.max(1, pos));
  tr.setSelection(TextSelection.near($pos));
  editor.view.dispatch(tr);
  return true;
}

export function duplicateSelectedBlocks(editor: Editor, hovered: TopLevelBlock | null = null): boolean {
  const blocks = blocksForMenu(editor.state, hovered);
  const first = blocks[0];
  const last = blocks[blocks.length - 1];
  if (!first || !last) return false;
  const slice = editor.state.doc.slice(first.pos, last.end);
  const copies: PMNode[] = [];
  slice.content.forEach((node) => copies.push(clearBlockId(node)));
  const tr = editor.state.tr.insert(last.end, Fragment.from(copies));
  const size = last.end - first.pos;
  tr.setSelection(blockSelection(tr.doc, last.end, last.end + size));
  editor.view.dispatch(tr);
  return true;
}

export function moveSelectedBlocks(editor: Editor, direction: 1 | -1): boolean {
  const blocks = selectedTopLevelBlocks(editor.state);
  const first = blocks[0];
  const last = blocks[blocks.length - 1];
  if (!first || !last) return false;
  const { doc } = editor.state;
  const index = doc.resolve(first.pos).index(0);
  const size = last.end - first.pos;
  if (direction < 0) {
    if (index === 0) return false;
    const prev = doc.child(index - 1);
    const prevPos = first.pos - prev.nodeSize;
    const slice = doc.slice(first.pos, last.end);
    const tr = editor.state.tr.delete(first.pos, last.end).insert(prevPos, slice.content);
    tr.setSelection(blockSelection(tr.doc, prevPos, prevPos + size));
    stampAnnouncement(tr, getMessages(editor).announcements.movedUp);
    editor.view.dispatch(tr);
    return true;
  }
  if (index + blocks.length >= doc.childCount) return false;
  const next = doc.child(index + blocks.length);
  const slice = doc.slice(first.pos, last.end);
  const tr = editor.state.tr.delete(first.pos, last.end);
  const insertAt = first.pos + next.nodeSize;
  tr.insert(insertAt, slice.content);
  tr.setSelection(blockSelection(tr.doc, insertAt, insertAt + size));
  stampAnnouncement(tr, getMessages(editor).announcements.movedDown);
  editor.view.dispatch(tr);
  return true;
}

/** True when `id` is valid for every block in the set. */
export function canApplyTurnInto(editor: Editor, id: string, blocks: readonly TopLevelBlock[]): boolean {
  if (!blocks.length || !coreBlockAvailable(editor, id)) return false;
  if (id === "blockquote" || id === "callout" || id === "toggle") return true;
  return blocks.every((block) => canConvertText(editor, block));
}

export function turnSelectedBlocksInto(
  editor: Editor,
  id: string,
  hovered: TopLevelBlock | null = null,
): boolean {
  const blocks = blocksForMenu(editor.state, hovered);
  if (!canApplyTurnInto(editor, id, blocks)) return false;
  const content = contentForTurnInto(id, blocks);
  if (!content) return false;
  return replaceBlocks(editor, blocks, content);
}

export function colorSelectedBlocks(
  editor: Editor,
  color: string | null,
  hovered: TopLevelBlock | null = null,
): boolean {
  const blocks = blocksForMenu(editor.state, hovered);
  const first = blocks[0];
  const last = blocks[blocks.length - 1];
  if (!first || !last) return false;
  const from = Math.min(first.pos + 1, first.end);
  const to = Math.max(from, last.end - 1);
  const chain = editor.chain().focus().setTextSelection({ from, to });
  if (color) chain.setColor(color);
  else chain.unsetColor();
  return chain.run();
}

/** Shift-click a handle: grow the block selection from the anchor to `block`. */
export function extendBlockSelectionTo(editor: Editor, block: TopLevelBlock): boolean {
  const anchor = selectedTopLevelBlocks(editor.state)[0] ?? currentBlock(editor.state);
  if (!anchor) return false;
  const from = Math.min(anchor.pos, block.pos);
  const to = Math.max(anchor.end, block.end);
  editor.view.dispatch(editor.state.tr.setSelection(blockSelection(editor.state.doc, from, to)));
  return true;
}

function gutterHit(view: EditorView, event: MouseEvent): boolean {
  if (event.button !== 0 || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return false;
  const dom = view.dom as HTMLElement;
  const frame = dom.closest("[data-editor-frame]");
  if (!(frame instanceof HTMLElement)) return false;
  const content = dom.getBoundingClientRect();
  const bounds = frame.getBoundingClientRect();
  const rtl = frame.dir === "rtl" || frame.closest("[dir='rtl']") != null;
  if (event.clientY < bounds.top || event.clientY > bounds.bottom) return false;
  return rtl ? event.clientX > content.right && event.clientX <= bounds.right : event.clientX < content.left && event.clientX >= bounds.left;
}

function selectSpanAt(view: EditorView, startY: number, currentY: number) {
  const rect = (view.dom as HTMLElement).getBoundingClientRect();
  const x = rect.left + Math.min(12, rect.width / 2);
  const start = view.posAtCoords({ left: x, top: startY });
  const end = view.posAtCoords({ left: x, top: currentY });
  if (!start || !end) return;
  const fromBlock = getTopLevelBlockAt(view, start.pos);
  const toBlock = getTopLevelBlockAt(view, end.pos);
  if (!fromBlock || !toBlock) return;
  const from = Math.min(fromBlock.pos, toBlock.pos);
  const to = Math.max(fromBlock.end, toBlock.end);
  view.dispatch(view.state.tr.setSelection(blockSelection(view.state.doc, from, to)));
}

/**
 * Notion-style block selection. Shift+Arrow at a block edge grows a
 * node-range selection. Mod-a selects the current block, then every block.
 * Escape does the same once a block is already selected. The gutter drag
 * selects every block the pointer crosses.
 */
export const MultiBlockSelection = Extension.create<{ shortcuts: ResolvedShortcuts }>({
  name: "multiBlockSelection",
  priority: 1000,
  addOptions() {
    return { shortcuts: resolveShortcuts() };
  },
  addKeyboardShortcuts() {
    const shortcuts = this.options.shortcuts;
    const extend = (direction: 1 | -1, fallback: "Shift-ArrowDown" | "Shift-ArrowUp") => () => {
      const editor = this.editor;
      if (!atBlockEdge(editor.state, direction)) {
        if (!shortcutKeys(shortcuts[direction === 1 ? "extendSelectionDown" : "extendSelectionUp"]).includes(fallback)) {
          return false;
        }
        runDefaultShift(editor.view, fallback);
        return true;
      }
      return dispatch(editor.view, extendBlockSelection(editor.state, direction));
    };
    return bindShortcuts(shortcuts, {
      extendSelectionDown: extend(1, "Shift-ArrowDown"),
      extendSelectionUp: extend(-1, "Shift-ArrowUp"),
      selectAllBlocks: () =>
        dispatch(this.editor.view, widenBlockSelection(this.editor.state) ?? selectAllBlocks(this.editor.state)),
      escapeSelection: () => {
        const editor = this.editor;
        const selected = selectedTopLevelBlocks(editor.state);
        if (!selected.length) return false;
        if (selected.length < editor.state.doc.childCount) {
          return dispatch(editor.view, selectAllBlocks(editor.state));
        }
        const first = selected[0];
        if (!first) return false;
        const pos = Math.min(first.pos + 1, editor.state.doc.content.size);
        editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(pos))));
        return true;
      },
      moveSelectionDown: () => moveSelectedBlocks(this.editor, 1),
      moveSelectionUp: () => moveSelectedBlocks(this.editor, -1),
      deleteSelection: () =>
        selectedTopLevelBlocks(this.editor.state).length > 1 ? deleteSelectedBlocks(this.editor) : false,
    });
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        props: {
          handleDOMEvents: {
            mousedown: (view, event) => {
              if (!gutterHit(view, event)) return false;
              event.preventDefault();
              const startY = event.clientY;
              selectSpanAt(view, startY, startY);
              const move = (ev: MouseEvent) => selectSpanAt(view, startY, ev.clientY);
              const up = () => {
                document.removeEventListener("mousemove", move);
                document.removeEventListener("mouseup", up);
              };
              document.addEventListener("mousemove", move);
              document.addEventListener("mouseup", up);
              return true;
            },
          },
        },
      }),
    ];
  },
});
