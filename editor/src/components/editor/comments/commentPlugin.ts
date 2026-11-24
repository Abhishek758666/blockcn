import type { Mark, Node as PMNode, MarkType } from "@tiptap/pm/model";
import { Fragment, Slice } from "@tiptap/pm/model";
import { isHistoryTransaction } from "@tiptap/pm/history";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { AddMarkStep, RemoveMarkStep } from "@tiptap/pm/transform";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { CommentStore } from "./commentTypes";

export const COMMENT_MARK = "comment";

export interface CommentRange {
  from: number;
  to: number;
}

/** How a thread was opened: `click` in the text, `keyboard` (takes focus), or `sidebar` (no popover). */
export type CommentActiveSource = "click" | "keyboard" | "sidebar";

export interface CommentPluginState {
  /** Thread whose popover is open, or null. */
  activeThreadId: string | null;
  activeSource: CommentActiveSource;
  /** Selection waiting for its first comment, or null. */
  composing: CommentRange | null;
  decorations: DecorationSet;
}

export type CommentMeta =
  | { type: "refresh" }
  | { type: "active"; threadId: string | null; source?: CommentActiveSource }
  | { type: "compose"; range: CommentRange | null };

export const commentPluginKey = new PluginKey<CommentPluginState>("blockcnComments");

export function threadIdOf(mark: Mark): string | null {
  const id = mark.attrs.threadId;
  return typeof id === "string" && id ? id : null;
}

/** Thread ids of the comment marks at `pos` (the text just after it, else before it). */
export function threadIdsAt(doc: PMNode, pos: number): string[] {
  const $pos = doc.resolve(pos);
  const marks = [...($pos.nodeAfter?.marks ?? []), ...($pos.nodeBefore?.marks ?? [])];
  const ids = marks.filter((mark) => mark.type.name === COMMENT_MARK).map(threadIdOf);
  return [...new Set(ids.filter((id): id is string => Boolean(id)))];
}

/** Every thread id anchored in `doc`, in document order. */
export function threadIdsInDoc(doc: PMNode): string[] {
  const ids = new Set<string>();
  doc.descendants((node) => {
    for (const mark of node.marks) {
      if (mark.type.name !== COMMENT_MARK) continue;
      const id = threadIdOf(mark);
      if (id) ids.add(id);
    }
  });
  return [...ids];
}

/** First and last position of a thread's anchor, or null when it is not in the document. */
export function threadRange(doc: PMNode, threadId: string): CommentRange | null {
  let from = -1;
  let to = -1;
  doc.descendants((node, pos) => {
    if (!node.isInline) return;
    if (!node.marks.some((mark) => mark.type.name === COMMENT_MARK && threadIdOf(mark) === threadId)) return;
    if (from < 0) from = pos;
    to = pos + node.nodeSize;
  });
  return from < 0 ? null : { from, to };
}

function decorationsFor(
  node: PMNode,
  pos: number,
  isOpen: (threadId: string) => boolean,
  activeThreadId: string | null,
): Decoration[] {
  const out: Decoration[] = [];
  const ids = node.marks
    .filter((mark) => mark.type.name === COMMENT_MARK)
    .map(threadIdOf)
    .filter((id): id is string => Boolean(id && isOpen(id)));
  if (ids.length === 0) return out;
  const active = activeThreadId !== null && ids.includes(activeThreadId);
  out.push(
    Decoration.inline(pos, pos + node.nodeSize, {
      class: `blockcn-comment${active ? " is-active" : ""}${ids.length > 1 ? " is-overlap" : ""}`,
      "data-comment-threads": ids.join(" "),
    }),
  );
  return out;
}

function textblockDecorations(block: PMNode, start: number, isOpen: (id: string) => boolean, active: string | null) {
  const out: Decoration[] = [];
  block.forEach((child, offset) => {
    out.push(...decorationsFor(child, start + offset, isOpen, active));
  });
  return out;
}

function buildAll(doc: PMNode, isOpen: (id: string) => boolean, active: string | null, composing: CommentRange | null) {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    decorations.push(...textblockDecorations(node, pos + 1, isOpen, active));
    return false;
  });
  if (composing && composing.from < composing.to) {
    decorations.push(Decoration.inline(composing.from, composing.to, { class: "blockcn-comment is-pending" }, { pending: true }));
  }
  return DecorationSet.create(doc, decorations);
}

/** Ranges of the new doc that `tr` touched, including mark-only steps. */
function changedRanges(tr: Transaction): CommentRange[] {
  const ranges: CommentRange[] = [];
  tr.steps.forEach((step, index) => {
    const after = tr.mapping.slice(index + 1);
    const push = (from: number, to: number) => {
      ranges.push({ from: after.map(from, -1), to: after.map(to, 1) });
    };
    if (step instanceof AddMarkStep || step instanceof RemoveMarkStep) push(step.from, step.to);
    step.getMap().forEach((_oldStart, _oldEnd, newStart, newEnd) => push(newStart, newEnd));
  });
  return ranges;
}

/** Re-reads only the textblocks a transaction touched. Keeps typing cheap in long documents. */
function updateDecorations(
  set: DecorationSet,
  tr: Transaction,
  isOpen: (id: string) => boolean,
  active: string | null,
): DecorationSet {
  let next = set.map(tr.mapping, tr.doc);
  const doc = tr.doc;
  const size = doc.content.size;
  const seen = new Set<number>();
  for (const range of changedRanges(tr)) {
    const from = Math.max(0, Math.min(range.from, range.to) - 1);
    const to = Math.min(size, Math.max(range.from, range.to) + 1);
    doc.nodesBetween(from, to, (node, pos) => {
      if (!node.isTextblock) return true;
      if (seen.has(pos)) return false;
      seen.add(pos);
      const start = pos + 1;
      const end = pos + node.nodeSize - 1;
      next = next.remove(next.find(start, end, (spec) => !spec.pending));
      next = next.add(doc, textblockDecorations(node, start, isOpen, active));
      return false;
    });
  }
  return next;
}

function mapRange(range: CommentRange | null, tr: Transaction): CommentRange | null {
  if (!range || !tr.docChanged) return range;
  const from = tr.mapping.map(range.from, 1);
  const to = tr.mapping.map(range.to, -1);
  return from < to ? { from, to } : null;
}

/** Strips comment marks whose thread is already anchored in `doc`, or that this editor does not know. */
function filterPastedMarks(fragment: Fragment, keep: (threadId: string) => boolean, type: MarkType): Fragment {
  const nodes: PMNode[] = [];
  fragment.forEach((node) => {
    let next = node;
    if (node.content.size > 0) next = node.copy(filterPastedMarks(node.content, keep, type));
    const marks = next.marks.filter((mark) => mark.type !== type || keep(threadIdOf(mark) ?? ""));
    if (marks.length !== next.marks.length) next = next.mark(marks);
    nodes.push(next);
  });
  return Fragment.fromArray(nodes);
}

export function createCommentPlugin(getStore: () => CommentStore | null, markType: () => MarkType | undefined) {
  const isOpenIn = (store: CommentStore | null) => (threadId: string) => store?.get(threadId)?.status === "open";
  // Threads this editor has seen in the store, and ones that have since been
  // deleted. A thread that was never loaded is neither, so an undo must not
  // strip its anchor.
  const seen = new Set<string>();
  const removed = new Set<string>();
  const noteStore = (store: CommentStore) => {
    const current = new Set(store.list().map((thread) => thread.id));
    for (const id of seen) {
      if (!current.has(id)) removed.add(id);
    }
    for (const id of current) {
      seen.add(id);
      removed.delete(id);
    }
  };
  return new Plugin<CommentPluginState>({
    key: commentPluginKey,
    state: {
      init: (_config, state) => ({
        activeThreadId: null,
        activeSource: "click",
        composing: null,
        decorations: buildAll(state.doc, isOpenIn(getStore()), null, null),
      }),
      apply(tr, prev, _old, state: EditorState): CommentPluginState {
        const meta = tr.getMeta(commentPluginKey) as CommentMeta | undefined;
        const isOpen = isOpenIn(getStore());
        let { activeThreadId, activeSource } = prev;
        let composing = mapRange(prev.composing, tr);
        if (meta?.type === "active") {
          activeThreadId = meta.threadId;
          activeSource = meta.source ?? "click";
          if (meta.threadId) composing = null;
        }
        if (meta?.type === "compose") {
          composing = meta.range;
          if (meta.range) activeThreadId = null;
        }
        if (activeThreadId && !getStore()?.get(activeThreadId)) activeThreadId = null;
        if (meta || activeThreadId !== prev.activeThreadId) {
          return { activeThreadId, activeSource, composing, decorations: buildAll(state.doc, isOpen, activeThreadId, composing) };
        }
        if (!tr.docChanged) return prev;
        let decorations = updateDecorations(prev.decorations, tr, isOpen, activeThreadId);
        if (prev.composing && !composing) {
          decorations = decorations.remove(decorations.find(undefined, undefined, (spec) => Boolean(spec.pending)));
        }
        return { activeThreadId, activeSource, composing, decorations };
      },
    },
    appendTransaction(transactions, oldState, newState) {
      const store = getStore();
      if (store) noteStore(store);
      if (!transactions.some((tr) => tr.docChanged && isHistoryTransaction(tr))) return null;
      const type = markType();
      if (!store || !type) return null;
      const before = new Set(threadIdsInDoc(oldState.doc));
      const tr = newState.tr;
      let changed = false;
      newState.doc.descendants((node, pos) => {
        if (!node.isText) return;
        for (const mark of node.marks) {
          if (mark.type !== type) continue;
          const id = threadIdOf(mark);
          // Only a mark this undo/redo brought back, for a thread that was
          // deleted here. A remote thread the store has not loaded yet stays.
          if (!id || before.has(id) || !removed.has(id)) continue;
          tr.removeMark(pos, pos + node.nodeSize, mark);
          changed = true;
        }
      });
      if (!changed) return null;
      tr.setMeta("addToHistory", false);
      return tr;
    },
    props: {
      decorations: (state) => commentPluginKey.getState(state)?.decorations,
      handleClick(view, pos) {
        const store = getStore();
        const ids = threadIdsAt(view.state.doc, pos).filter((id) => store?.get(id)?.status === "open");
        const current = commentPluginKey.getState(view.state)?.activeThreadId ?? null;
        const next = ids.length === 0 ? null : ids.includes(current ?? "") ? current : ids[0];
        if (next !== current) view.dispatch(view.state.tr.setMeta(commentPluginKey, { type: "active", threadId: next }));
        return false;
      },
      handleKeyDown(view, event) {
        if (event.key !== "Escape") return false;
        const state = commentPluginKey.getState(view.state);
        if (!state?.activeThreadId && !state?.composing) return false;
        view.dispatch(
          view.state.tr.setMeta(commentPluginKey, state.composing ? { type: "compose", range: null } : { type: "active", threadId: null }),
        );
        return true;
      },
      transformPasted(slice, view: EditorView) {
        const type = markType();
        if (!type) return slice;
        // A moved selection keeps its thread; a copy would be a second anchor for it.
        if (view.dragging?.move) return slice;
        const store = getStore();
        const anchored = new Set(threadIdsInDoc(view.state.doc));
        const keep = (threadId: string) => Boolean(threadId) && !anchored.has(threadId) && Boolean(store?.get(threadId));
        return new Slice(filterPastedMarks(slice.content, keep, type), slice.openStart, slice.openEnd);
      },
    },
  });
}
