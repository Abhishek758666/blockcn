import type { Editor, JSONContent } from "@tiptap/core";
import { Fragment, type Node as PMNode } from "@tiptap/pm/model";
import type { Transaction } from "@tiptap/pm/state";

/** Props the core schema stores on a block, besides `blockId`. */
export interface BlockPropsMap {
  paragraph: { textAlign?: string | null };
  heading: { level?: number; textAlign?: string | null };
  blockquote: { textAlign?: string | null };
  callout: { emoji?: string | null; color?: string | null };
  toggle: { open?: boolean };
  bulletList: { textAlign?: string | null };
  orderedList: { start?: number | null };
  listItem: { textAlign?: string | null };
  taskList: Record<string, never>;
  taskItem: { checked?: boolean };
  codeBlock: {
    language?: string | null;
    filename?: string | null;
    lineNumbers?: boolean;
    wordWrap?: boolean;
    highlightLines?: string | null;
  };
  column: { width?: number | null };
  columns: Record<string, unknown>;
}

export type KnownBlockType = keyof BlockPropsMap;

/**
 * A block in the editor, keyed by its `blockId`. The union matches the core
 * schema and is maintained by hand. Any other node name is still a `Block`
 * with open props. `id` is null until a block-link or this API assigns one.
 */
export type Block = {
  [Type in KnownBlockType]: {
    id: string | null;
    type: Type;
    props: BlockPropsMap[Type];
    text?: string;
    content?: Block[];
  };
}[KnownBlockType] | {
  id: string | null;
  type: string;
  props: Record<string, unknown>;
  text?: string;
  content?: Block[];
};

export type BlockPlacement = "before" | "after" | "nested";

export interface BlockInput {
  id?: string | null;
  type: string;
  props?: Record<string, unknown>;
  text?: string;
  content?: BlockInput[];
}

export interface BlockApi {
  /** Top-level blocks. Reading this does not assign ids. */
  readonly document: Block[];
  getBlock(id: string): Block | null;
  insertBlocks(blocks: readonly BlockInput[], ref: string, placement: BlockPlacement): boolean;
  updateBlock(id: string, partial: { text?: string; props?: Record<string, unknown> }): boolean;
  removeBlocks(ids: readonly string[]): boolean;
  moveBlock(id: string, ref: string, placement: BlockPlacement): boolean;
  replaceBlocks(ids: readonly string[], blocks: readonly BlockInput[]): boolean;
}

function blockIdOf(node: PMNode): string | null {
  const id = node.attrs.blockId;
  return typeof id === "string" && id ? id : null;
}

function toBlock(node: PMNode): Block {
  const props = { ...node.attrs } as Record<string, unknown>;
  delete props.blockId;
  const block = {
    id: blockIdOf(node),
    type: node.type.name,
    props,
  } as Block;
  if (node.isTextblock) {
    block.text = node.textContent;
    return block;
  }
  const content: Block[] = [];
  node.forEach((child) => {
    if (child.isBlock) content.push(toBlock(child));
  });
  if (content.length) block.content = content;
  return block;
}

function findBlock(doc: PMNode, id: string): { pos: number; node: PMNode } | null {
  let found: { pos: number; node: PMNode } | null = null;
  doc.descendants((node, pos) => {
    if (found) return false;
    if (blockIdOf(node) === id) {
      found = { pos, node };
      return false;
    }
  });
  return found;
}

function nodeFromBlock(editor: Editor, block: BlockInput): PMNode {
  const type = editor.schema.nodes[block.type];
  if (!type) throw new Error(`Unknown block type "${block.type}"`);
  const id = block.id || crypto.randomUUID();
  const attrs = { ...(block.props ?? {}), blockId: id };
  if (block.content?.length) {
    return type.create(attrs, Fragment.from(block.content.map((child) => nodeFromBlock(editor, child))));
  }
  if (block.text && type.isTextblock) return type.create(attrs, editor.schema.text(block.text));
  return type.create(attrs);
}

function dispatch(editor: Editor, build: (tr: Transaction) => void): boolean {
  const tr = editor.state.tr;
  build(tr);
  if (!tr.steps.length) return false;
  editor.view.dispatch(tr);
  return true;
}

export function createBlockApi(editor: Editor): BlockApi {
  return {
    get document() {
      const blocks: Block[] = [];
      editor.state.doc.forEach((node) => blocks.push(toBlock(node)));
      return blocks;
    },
    getBlock(id) {
      const found = findBlock(editor.state.doc, id);
      return found ? toBlock(found.node) : null;
    },
    insertBlocks(blocks, ref, placement) {
      return dispatch(editor, (tr) => {
        const anchor = findBlock(tr.doc, ref);
        if (!anchor) return;
        const nodes = blocks.map((block) => nodeFromBlock(editor, block));
        const at =
          placement === "before"
            ? anchor.pos
            : placement === "after"
              ? anchor.pos + anchor.node.nodeSize
              : anchor.pos + anchor.node.nodeSize - 1;
        tr.insert(at, nodes);
      });
    },
    updateBlock(id, partial) {
      return dispatch(editor, (tr) => {
        const found = findBlock(tr.doc, id);
        if (!found) return;
        const attrs = { ...found.node.attrs, ...(partial.props ?? {}) };
        if (partial.text != null && found.node.isTextblock) {
          const text = partial.text ? editor.schema.text(partial.text) : null;
          tr.replaceWith(found.pos, found.pos + found.node.nodeSize, found.node.type.create(attrs, text));
          return;
        }
        tr.setNodeMarkup(found.pos, undefined, attrs);
      });
    },
    removeBlocks(ids) {
      return dispatch(editor, (tr) => {
        const found = ids
          .map((id) => findBlock(tr.doc, id))
          .filter((block): block is { pos: number; node: PMNode } => block != null)
          .sort((a, b) => b.pos - a.pos);
        for (const block of found) tr.delete(block.pos, block.pos + block.node.nodeSize);
      });
    },
    moveBlock(id, ref, placement) {
      return dispatch(editor, (tr) => {
        const source = findBlock(tr.doc, id);
        const anchor = findBlock(tr.doc, ref);
        if (!source || !anchor || source.pos === anchor.pos) return;
        let at =
          placement === "before"
            ? anchor.pos
            : placement === "after"
              ? anchor.pos + anchor.node.nodeSize
              : anchor.pos + anchor.node.nodeSize - 1;
        const node = source.node;
        const start = source.pos;
        const end = start + node.nodeSize;
        if (at > start && at < end) return;
        tr.delete(start, end);
        if (at > start) at = tr.mapping.map(at);
        tr.insert(at, node);
      });
    },
    replaceBlocks(ids, blocks) {
      return dispatch(editor, (tr) => {
        const found = ids
          .map((id) => findBlock(tr.doc, id))
          .filter((block): block is { pos: number; node: PMNode } => block != null)
          .sort((a, b) => a.pos - b.pos);
        if (!found.length) return;
        const at = found[0]!.pos;
        for (const block of [...found].reverse()) tr.delete(block.pos, block.pos + block.node.nodeSize);
        tr.insert(tr.mapping.map(at), blocks.map((block) => nodeFromBlock(editor, block)));
      });
    },
  };
}

/** JSON of a document the block API has not touched still omits empty block ids. */
export function jsonWithoutAssignedIds(json: JSONContent): boolean {
  if (json.attrs && typeof json.attrs.blockId === "string" && json.attrs.blockId) return false;
  return (json.content ?? []).every(jsonWithoutAssignedIds);
}
