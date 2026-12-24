import { Extension } from "@tiptap/core";
import type { Node as PMNode, Slice } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import { closeHistory } from "@tiptap/pm/history";
import { Plugin, Selection } from "@tiptap/pm/state";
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

/** Match the native block cursor: one midpoint per gap, including nested lists. */
export function blockDropLine(view: EditorView, pos: number) {
  const { nodeBefore, nodeAfter } = view.state.doc.resolve(pos);
  const previous = nodeBefore && view.nodeDOM(pos - nodeBefore.nodeSize);
  const next = nodeAfter && view.nodeDOM(pos);
  const above = previous instanceof HTMLElement ? previous.getBoundingClientRect() : null;
  const below = next instanceof HTMLElement ? next.getBoundingClientRect() : null;
  const edge = above ?? below;
  if (!edge) return null;
  const y = above && below ? (above.bottom + below.top) / 2 : above ? above.bottom : edge.top;
  return { pos, left: edge.left, width: edge.width, y };
}

/** Resolve a block drag over text without using a character offset as a drop site.
 * Undefined leaves non-text targets to ProseMirror. Null rejects an invalid site.
 */
export function textBlockDrop(view: EditorView, event: DragEvent, slice: Slice) {
  if (slice.openStart || slice.openEnd || !slice.content.firstChild?.isBlock) return;
  // In list padding the browser can report a caret in the preceding item.
  // Hit-test inside the row instead, keeping the pointer's vertical position.
  let target = event.target instanceof Element ? event.target : null;
  if (target?.matches("ul, ol")) {
    const first = target.firstElementChild?.getBoundingClientRect();
    if (first) target = target.ownerDocument.elementFromPoint(first.left + first.width / 2, event.clientY);
  }
  const text = target?.closest("p, h1, h2, h3, h4, h5, h6") ??
    target?.closest("li")?.querySelector(":scope > p, :scope > div > p");
  const posAtPointer = text && view.dom.contains(text)
    ? view.posAtDOM(text, 0)
    : view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
  if (posAtPointer == null) return;
  const $hit = view.state.doc.resolve(posAtPointer);
  if (!$hit.parent.isTextblock) return;
  let depth = $hit.depth;
  if (LIST_ITEMS.has(slice.content.firstChild.type.name)) {
    while (depth > 0 && !LIST_ITEMS.has($hit.node(depth).type.name)) depth--;
    if (!depth) return null;
  }
  const element = view.nodeDOM($hit.before(depth));
  if (!(element instanceof HTMLElement)) return null;
  const rect = element.getBoundingClientRect();
  const before = event.clientY < rect.top + rect.height / 2;
  const pos = before ? $hit.before(depth) : $hit.after(depth);
  const parent = $hit.node(depth - 1);
  const index = $hit.index(depth - 1) + (before ? 0 : 1);
  if (!parent.canReplace(index, index, slice.content)) return null;
  if (sliceNodes(slice).some((node) => !allowBlockDrop(parent.type.name, node.type.name))) return null;
  return blockDropLine(view, pos);
}

/** Swallows an internal block drag that {@link allowBlockDrop} rejects. */
export const BlockDropGuard = Extension.create({
  name: "blockDropGuard",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        // Collapse the drop selection before the handle restores its node range.
        // Text-only lookup skips atoms such as images and horizontal rules.
        appendTransaction(transactions, _oldState, state) {
          if (state.selection.empty || !transactions.some((tr) => tr.getMeta("uiEvent") === "drop")) return null;
          const { $from } = state.selection;
          const caret = Selection.findFrom($from, 1, true) ?? Selection.findFrom($from, -1, true);
          return caret ? state.tr.setSelection(caret) : null;
        },
        props: {
          handleDrop(view, event, slice, moved) {
            if (!moved) return false;
            const boundary = textBlockDrop(view, event, slice);
            if (boundary !== undefined) {
              const { from, to, $from } = view.state.selection;
              if (!boundary || TABLE_CELLS.has($from.parent.type.name)) return true;
              if (!view.state.doc.slice(from, to).content.eq(slice.content)) return true;
              if (boundary.pos >= from && boundary.pos <= to) return true;
              const tr = closeHistory(view.state.tr).deleteSelection();
              const at = tr.mapping.map(boundary.pos);
              tr.insert(at, slice.content);
              tr.setSelection(Selection.near(tr.doc.resolve(at)));
              view.dispatch(tr.setMeta("uiEvent", "drop"));
              view.focus();
              return true;
            }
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
