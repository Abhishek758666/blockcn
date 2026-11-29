import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import { stampAnnouncement } from "../a11y/announce";
import { getTopLevelBlockAt, type TopLevelBlock } from "../commands/blockCommands";
import { getMessages } from "../i18n/I18n";
import { isEditorLocked } from "../lock/EditorLock";
import { blockSelection, selectedTopLevelBlocks } from "../selection/multiBlock";
import { allowBlockDrop } from "./blockDrop";

export const TOUCH_DRAG_DELAY_MS = 350;
export const TOUCH_DRAG_SLOP_PX = 12;
export const TOUCH_DRAG_EDGE_PX = 56;

export interface TouchPoint {
  x: number;
  y: number;
}

export type TouchDragPhase = "idle" | "pending" | "dragging";

export interface TouchDragState {
  phase: TouchDragPhase;
  pointerId: number | null;
  origin: TouchPoint | null;
  point: TouchPoint | null;
  startedAt: number;
}

export type TouchDragEffect = "none" | "start" | "move" | "drop" | "cancel";

export interface TouchDragResult {
  state: TouchDragState;
  effect: TouchDragEffect;
  point: TouchPoint | null;
}

export type TouchDragInput =
  | { type: "down"; pointerId: number; point: TouchPoint; time: number }
  | { type: "move"; pointerId: number; point: TouchPoint; time: number }
  | { type: "up"; pointerId: number; time: number }
  | { type: "cancel"; pointerId: number }
  | { type: "tick"; pointerId: number; time: number };

export function idleTouchDrag(): TouchDragState {
  return { phase: "idle", pointerId: null, origin: null, point: null, startedAt: 0 };
}

/**
 * Pixels to scroll this frame while a drag is near an edge.
 * Negative scrolls up. The hit test uses the content's horizontal center, so RTL matches LTR.
 */
export function touchDragScroll(pointY: number, top: number, bottom: number, edge = TOUCH_DRAG_EDGE_PX): number {
  if (pointY < top + edge) {
    const closeness = 1 - Math.max(0, pointY - top) / edge;
    return -Math.max(1, Math.ceil(14 * closeness));
  }
  if (pointY > bottom - edge) {
    const closeness = 1 - Math.max(0, bottom - pointY) / edge;
    return Math.max(1, Math.ceil(14 * closeness));
  }
  return 0;
}

function distance(a: TouchPoint, b: TouchPoint) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Long-press drag. A move past the slop before the delay is a scroll and cancels. */
export function reduceTouchDrag(
  state: TouchDragState,
  event: TouchDragInput,
  options?: { delayMs?: number; slopPx?: number },
): TouchDragResult {
  const delay = options?.delayMs ?? TOUCH_DRAG_DELAY_MS;
  const slop = options?.slopPx ?? TOUCH_DRAG_SLOP_PX;
  const keep = (effect: TouchDragEffect = "none"): TouchDragResult => ({ state, effect, point: state.point });

  if (event.type === "down") {
    if (state.phase !== "idle") return keep();
    const next = { phase: "pending" as const, pointerId: event.pointerId, origin: event.point, point: event.point, startedAt: event.time };
    return { state: next, effect: "none", point: event.point };
  }
  if (state.phase === "idle" || state.pointerId !== event.pointerId) return keep();

  if (event.type === "cancel") return { state: idleTouchDrag(), effect: "cancel", point: state.point };

  if (event.type === "up") {
    if (state.phase === "dragging") return { state: idleTouchDrag(), effect: "drop", point: state.point };
    return { state: idleTouchDrag(), effect: "none", point: state.point };
  }

  if (event.type === "move") {
    if (state.phase === "pending" && state.origin && distance(state.origin, event.point) > slop) {
      return { state: idleTouchDrag(), effect: "cancel", point: event.point };
    }
    const next = { ...state, point: event.point };
    return { state: next, effect: state.phase === "dragging" ? "move" : "none", point: event.point };
  }

  if (state.phase === "pending" && event.time - state.startedAt >= delay) {
    return { state: { ...state, phase: "dragging" }, effect: "start", point: state.point };
  }
  return keep();
}

/** The handle's block, or the whole top-level selection when the handle's block is in it. */
export function blocksToDrag(editor: Editor, block: TopLevelBlock): TopLevelBlock[] {
  const selected = selectedTopLevelBlocks(editor.state);
  if (selected.length > 1 && selected.some((item) => item.pos === block.pos)) return selected;
  return [block];
}

/** Where a top-level drop lands. `null` means the pointer is still over the dragged blocks. */
export function dropBoundary(
  view: EditorView,
  clientY: number,
  source: { start: number; end: number },
): number | null {
  const rect = (view.dom as HTMLElement).getBoundingClientRect();
  const outside = (): number | null => {
    if (clientY <= rect.top) return source.start === 0 ? null : 0;
    if (clientY >= rect.bottom) {
      const end = view.state.doc.content.size;
      return source.end === end ? null : end;
    }
    return null;
  };
  const hit = view.posAtCoords({ left: rect.left + rect.width / 2, top: clientY });
  if (!hit) return outside();
  const block = getTopLevelBlockAt(view, hit.pos);
  if (!block) return outside();
  const dom = view.nodeDOM(block.pos);
  const before = dom instanceof HTMLElement ? clientY < dom.getBoundingClientRect().top + dom.getBoundingClientRect().height / 2 : true;
  const insert = before ? block.pos : block.end;
  if (insert >= source.start && insert <= source.end) return null;
  return insert;
}

/** Viewport Y of a top-level insert position, for the drop line. */
export function boundaryClientY(view: EditorView, insertPos: number): number | null {
  const dom = view.dom as HTMLElement;
  if (insertPos <= 0) {
    const first = dom.firstElementChild;
    return first instanceof HTMLElement ? first.getBoundingClientRect().top : dom.getBoundingClientRect().top;
  }
  if (insertPos >= view.state.doc.content.size) {
    const last = dom.lastElementChild;
    return last instanceof HTMLElement ? last.getBoundingClientRect().bottom : dom.getBoundingClientRect().bottom;
  }
  const node = view.nodeDOM(insertPos);
  return node instanceof HTMLElement ? node.getBoundingClientRect().top : null;
}

/** Moves top-level blocks to `insertBefore` in one transaction. Refuses a locked or read-only editor. */
export function moveTopLevelBlocks(editor: Editor, blocks: readonly TopLevelBlock[], insertBefore: number): boolean {
  if (!editor.isEditable || isEditorLocked(editor)) return false;
  const first = blocks[0];
  const last = blocks[blocks.length - 1];
  if (!first || !last) return false;
  const start = first.pos;
  const end = last.end;
  if (insertBefore >= start && insertBefore <= end) return false;
  const parent = editor.state.doc.resolve(Math.min(insertBefore, editor.state.doc.content.size)).parent;
  const nodes: PMNode[] = [];
  editor.state.doc.slice(start, end).content.forEach((node) => nodes.push(node));
  if (nodes.length === 0 || nodes.some((node) => !allowBlockDrop(parent.type.name, node.type.name))) return false;
  const tr = editor.state.tr.delete(start, end);
  const at = tr.mapping.map(insertBefore);
  tr.insert(at, editor.state.doc.slice(start, end).content);
  tr.setSelection(blockSelection(tr.doc, at, at + (end - start)));
  const messages = getMessages(editor).announcements;
  stampAnnouncement(tr, insertBefore < start ? messages.movedUp : messages.movedDown);
  editor.view.dispatch(tr);
  return true;
}
