import { Extension, type Editor, type JSONContent } from "@tiptap/core";
import { Fragment, type Node as PMNode } from "@tiptap/pm/model";
import type { TopLevelBlock } from "../commands/blockCommands";

/** Drops an empty block id so documents that were never linked stay unchanged. */
export function stripNullBlockIds(json: JSONContent): JSONContent {
  if (json.attrs && "blockId" in json.attrs && json.attrs.blockId == null) {
    const rest = { ...json.attrs };
    delete rest.blockId;
    if (Object.keys(rest).length === 0) delete json.attrs;
    else json.attrs = rest;
  }
  json.content?.forEach(stripNullBlockIds);
  return json;
}

/** A copy of `node` whose block id (and its descendants') is cleared. */
export function clearBlockId(node: PMNode): PMNode {
  const children: PMNode[] = [];
  node.forEach((child) => children.push(clearBlockId(child)));
  const content = children.length > 0 ? Fragment.from(children) : node.content;
  if (!("blockId" in node.attrs) || node.attrs.blockId == null) {
    return children.length > 0 ? node.copy(content) : node;
  }
  return node.type.create({ ...node.attrs, blockId: null }, content, node.marks);
}

function assignBlockId(editor: Editor, block: TopLevelBlock): string {
  const current = block.node.attrs.blockId;
  if (typeof current === "string" && current) return current;
  const id = crypto.randomUUID();
  editor.view.dispatch(editor.state.tr.setNodeAttribute(block.pos, "blockId", id));
  return id;
}

/** Writes `#block-<id>` for this block. The id is stored on the block the first time. */
export async function copyBlockLink(editor: Editor, block: TopLevelBlock): Promise<void> {
  const id = assignBlockId(editor, block);
  const url = new URL(window.location.href);
  url.hash = `block-${id}`;
  await navigator.clipboard.writeText(url.toString());
}

/** Scrolls to `#block-<id>` and marks that block. No-op when the hash or the block is absent. */
export function highlightBlockFromHash(editor: Editor): void {
  if (typeof window === "undefined") return;
  const match = /^#block-([^&]+)$/.exec(window.location.hash);
  if (!match) return;
  const id = decodeURIComponent(match[1]);
  let pos: number | null = null;
  editor.state.doc.descendants((node, nodePos) => {
    if (pos != null) return false;
    if (node.attrs.blockId === id) {
      pos = nodePos;
      return false;
    }
  });
  if (pos == null) return;
  const dom = editor.view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement)) return;
  dom.classList.add("block-link-target");
  dom.scrollIntoView?.({ block: "center" });
}

/**
 * Stable `blockId` on every node. Empty until a block link is copied, then
 * kept in the document. `@tiptap/extension-unique-id` is not installed.
 */
export const BlockId = Extension.create({
  name: "blockId",

  addGlobalAttributes() {
    return [
      {
        types: "nodes",
        attributes: {
          blockId: {
            default: null as string | null,
            keepOnSplit: false,
            parseHTML: (element) => element.getAttribute("data-block-id"),
            renderHTML: (attributes) => {
              const id = attributes.blockId;
              if (typeof id !== "string" || !id) return {};
              return { "data-block-id": id, id: `block-${id}` };
            },
          },
        },
      },
    ];
  },

  onBeforeCreate() {
    const read = this.editor.getJSON.bind(this.editor);
    this.editor.getJSON = () => stripNullBlockIds(read()) as ReturnType<typeof read>;
  },

  onCreate() {
    highlightBlockFromHash(this.editor);
  },
});
