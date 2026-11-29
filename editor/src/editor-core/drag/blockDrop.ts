import { Extension } from "@tiptap/core";
import type { Node as PMNode, Slice } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import { dropPoint } from "@tiptap/pm/transform";

const CONTAINERS = new Set(["doc", "column", "toggle", "callout"]);
const LISTS = new Set(["bulletList", "orderedList", "taskList"]);
const LIST_ITEMS = new Set(["listItem", "taskItem"]);
const TABLE_CELLS = new Set(["tableCell", "tableHeader"]);

/**
 * Whether a dragged block may land in `parent`.
 * Columns stay top-level. A column only moves inside its columns block.
 * A quote is one block: nothing can be dropped inside it.
 * Table cells and list items are refused: those drops are easy to mis-read
 * and the schema would otherwise nest a block there.
 */
export function allowBlockDrop(parentName: string, childName: string): boolean {
  if (childName === "column") return parentName === "columns";
  if (childName === "columns") return parentName === "doc";
  if (parentName === "blockquote") return false;
  if (TABLE_CELLS.has(parentName) || LIST_ITEMS.has(parentName)) return false;
  if (LISTS.has(parentName)) return LIST_ITEMS.has(childName);
  if (CONTAINERS.has(parentName)) return childName !== "column";
  return false;
}

function sliceNodes(slice: Slice): PMNode[] {
  const nodes: PMNode[] = [];
  slice.content.forEach((node) => nodes.push(node));
  return nodes;
}

/** True when this internal block drag should be ignored. File drops are left alone. */
export function refuseBlockDrop(doc: PMNode, pos: number, slice: Slice, sourceParent?: string): boolean {
  if (sourceParent && TABLE_CELLS.has(sourceParent)) return true;
  // Dragged text is an open slice or bare inline content; only whole blocks are guarded.
  if (slice.openStart > 0 || slice.openEnd > 0) return false;
  const nodes = sliceNodes(slice);
  if (nodes.length === 0 || nodes.every((node) => node.isInline)) return false;
  const insertAt = dropPoint(doc, pos, slice);
  if (insertAt == null) return true;
  const parent = doc.resolve(insertAt).parent;
  return nodes.some((node) => !allowBlockDrop(parent.type.name, node.type.name));
}

/** Swallows an internal block drag that {@link allowBlockDrop} rejects. */
export const BlockDropGuard = Extension.create({
  name: "blockDropGuard",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handleDrop(view, event, slice, moved) {
            if (!moved) return false;
            const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
            if (!coords) return false;
            const dragging = view.dragging as { node?: { $from: { parent: { type: { name: string } } } } } | null;
            return refuseBlockDrop(view.state.doc, coords.pos, slice, dragging?.node?.$from.parent.type.name);
          },
        },
      }),
    ];
  },
});
