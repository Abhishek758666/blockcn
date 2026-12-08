"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useMessages } from "../../components/editor/messagesContext";
import { format } from "../../editor-core/i18n/messages";
import type { Editor } from "@tiptap/core";
import {
  collectOutline,
  documentHasOutlineSource,
  HEADING_LEVELS,
  getOutlineLevels,
  subscribeOutlineLevels,
  writeOutlineLevels,
  type HeadingLevel,
  type OutlineItem,
} from "../../editor-core/outline/collectOutline";
import { ScrollArea } from "./kit";

interface OutlineNavProps {
  editor: Editor;
}

const MAX_MARKER_LINES = 20;
const SCROLL_OFFSET = 80;

function blockElement(editor: Editor, pos: number): HTMLElement | null {
  // No view while the editor is unmounted (a remount, or before the first mount).
  if (editor.isDestroyed) return null;
  const dom = editor.view.nodeDOM(pos);
  return dom instanceof HTMLElement ? dom : null;
}

function intersectsViewport(rect: DOMRect): boolean {
  return rect.bottom > 0 && rect.top < window.innerHeight;
}

/**
 * Which outline row is current.
 *
 * A fixed line under the top of the viewport is right when each section is
 * tall. When several short headings are on screen at once, that line lands
 * on a later heading than the one the caret is in. Prefer the outline item
 * that contains the selection while that block is visible, and otherwise
 * the topmost heading still on screen.
 */
function activeOutlinePos(editor: Editor, items: OutlineItem[]): number | null {
  if (items.length === 0 || editor.isDestroyed) return null;

  const { from } = editor.state.selection;
  const sel = editor.view.domAtPos(Math.max(from, 0));
  const selNode = sel.node instanceof HTMLElement ? sel.node : sel.node.parentElement;
  if (selNode && intersectsViewport(selNode.getBoundingClientRect())) {
    let containing: number | null = null;
    for (const item of items) {
      if (item.pos <= from) containing = item.pos;
      else break;
    }
    if (containing != null) return containing;
  }

  let topmostVisible: number | null = null;
  for (const item of items) {
    const dom = blockElement(editor, item.pos);
    if (!dom) continue;
    const rect = dom.getBoundingClientRect();
    if (rect.bottom <= 0) continue;
    if (rect.top >= window.innerHeight) break;
    if (topmostVisible == null) topmostVisible = item.pos;
    // Once the next heading sits fully below the anchor, the topmost
    // visible one is the section on screen. Keep scanning only while
    // later headings are still packed into the top anchor band — those
    // must not replace the heading the reader is actually at.
    if (rect.top > SCROLL_OFFSET) break;
  }

  return topmostVisible ?? items[0]?.pos ?? null;
}

/** How long typing must pause before the outline and its active row catch up. */
const SETTLE_MS = 150;

function sameOutline(a: OutlineItem[], b: OutlineItem[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, index) => {
    const other = b[index]!;
    return item.pos === other.pos && item.text === other.text && item.depth === other.depth && item.id === other.id && item.untitled === other.untitled;
  });
}

/** Evenly pick up to `max` items so the rail never exceeds that many lines. */
function sampleMarkers(items: OutlineItem[], max: number): OutlineItem[] {
  if (items.length <= max) return items;
  const indices = new Set<number>();
  for (let i = 0; i < max; i++) {
    indices.add(Math.round((i * (items.length - 1)) / (max - 1)));
  }
  return [...indices].sort((a, b) => a - b).map((index) => items[index]!);
}

/** Cursor position inside a heading or paragraph, or the first text block of a quote. */
function textPositionInBlock(editor: Editor, pos: number): number {
  const block = editor.state.doc.nodeAt(pos);
  if (!block) return pos + 1;
  if (block.isTextblock) return Math.min(pos + 1, pos + block.nodeSize - 1);
  let target: number | null = null;
  block.descendants((child, offset) => {
    if (target != null) return false;
    if (child.isTextblock) {
      target = pos + 1 + offset + 1;
      return false;
    }
  });
  return target ?? pos + 1;
}

function depthPadding(depth: number): string {
  if (depth <= 0) return "ps-2.5";
  if (depth === 1) return "ps-6";
  return "ps-10";
}

/**
 * ChatGPT-style outline: compact marker lines on the right; hovering the
 * rail opens a nested list of sections. Heading levels are a viewer
 * preference; pinned blocks come from the document.
 */
export function OutlineNav({ editor }: OutlineNavProps) {
  // Shared with table-of-contents blocks (and other tabs) through the levels store.
  const levels = useSyncExternalStore(subscribeOutlineLevels, getOutlineLevels, getOutlineLevels);
  const messages = useMessages(editor).outline;
  const [items, setItems] = useState<OutlineItem[]>(() => collectOutline(editor.state.doc, levels));
  const [hasSource, setHasSource] = useState(() =>
    documentHasOutlineSource(editor.state.doc),
  );
  const [activePos, setActivePos] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rootRef = useRef<HTMLElement>(null);

  const sections = useMemo(
    () => items.filter((item) => item.depth === 0),
    [items],
  );
  const markers = useMemo(
    () => sampleMarkers(sections, MAX_MARKER_LINES),
    [sections],
  );

  const clearCloseTimer = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimer.current = setTimeout(() => setOpen(false), 120);
  };

  const openPanel = () => {
    clearCloseTimer();
    setOpen(true);
  };

  useEffect(() => () => clearCloseTimer(), []);

  const itemsRef = useRef(items);
  // eslint-disable-next-line react-hooks/refs -- latest-value ref: written each render, read only in effects and event handlers
  itemsRef.current = items;

  // The outline only depends on the document. While typing it catches up after a short
  // pause instead of walking the document on every keystroke, and an unchanged outline
  // keeps its array so nothing re-renders.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let seen = editor.state.doc;
    const sync = () => {
      timer = null;
      if (editor.isDestroyed) return;
      seen = editor.state.doc;
      const next = collectOutline(seen, levels);
      setItems((current) => (sameOutline(current, next) ? current : next));
      setHasSource(documentHasOutlineSource(seen));
    };
    sync();
    const schedule = () => {
      if (editor.state.doc === seen) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(sync, SETTLE_MS);
    };
    editor.on("update", schedule);
    return () => {
      if (timer) clearTimeout(timer);
      editor.off("update", schedule);
    };
  }, [editor, levels]);

  // The active row reads layout. It never runs inside an editor update: scrolling updates it
  // once per frame, and edits or caret moves after typing pauses.
  useEffect(() => {
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const updateActive = () => {
      frame = 0;
      timer = null;
      if (editor.isDestroyed) return;
      const next = activeOutlinePos(editor, itemsRef.current);
      setActivePos((current) => (current === next ? current : next));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(updateActive);
    };
    const onEdit = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(updateActive, SETTLE_MS);
    };

    updateActive();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    editor.on("update", onEdit);
    editor.on("selectionUpdate", onEdit);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      editor.off("update", onEdit);
      editor.off("selectionUpdate", onEdit);
    };
  }, [editor]);

  // A new outline (headings added, removed, or renamed) picks its active row at once.
  useEffect(() => {
    const next = activeOutlinePos(editor, items);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the highlight follows the editor's selection and headings
    setActivePos((current) => (current === next ? current : next));
  }, [editor, items]);

  const toggleLevel = (level: HeadingLevel) => {
    const next = levels.includes(level)
      ? levels.filter((entry) => entry !== level)
      : [...levels, level].sort((a, b) => a - b);
    writeOutlineLevels(next);
  };

  if (!hasSource && items.length === 0) return null;

  // The outline catches up after typing pauses; a click in that moment uses the item's position now.
  const currentPos = (item: OutlineItem) =>
    collectOutline(editor.state.doc, levels).find((entry) => entry.id === item.id)?.pos ?? item.pos;

  const scrollTo = (pos: number) => {
    if (editor.isDestroyed) return;
    const dom = editor.view.nodeDOM(pos);
    if (dom instanceof HTMLElement) {
      const top =
        window.scrollY + dom.getBoundingClientRect().top - SCROLL_OFFSET;
      window.scrollTo({ top, behavior: "smooth" });
    }

    setActivePos(pos);
    setOpen(false);

    // Focus without scrollIntoView so it doesn't cancel the smooth window scroll.
    editor
      .chain()
      .focus(undefined, { scrollIntoView: false })
      .setTextSelection(textPositionInBlock(editor, pos))
      .run();
  };

  const markerActivePos = (() => {
    if (activePos == null) return null;
    if (markers.some((marker) => marker.pos === activePos)) return activePos;
    const activeIdx = items.findIndex((item) => item.pos === activePos);
    if (activeIdx < 0) return null;
    let closest = markers[0]?.pos ?? null;
    for (const marker of markers) {
      const idx = items.findIndex((item) => item.pos === marker.pos);
      if (idx <= activeIdx) closest = marker.pos;
    }
    return closest;
  })();

  const rail = markers.length > 0 ? markers : [{ pos: -1, text: "", depth: 0, id: "empty" }];

  return (
    <nav
      ref={rootRef}
      aria-label={messages.label}
      data-outline=""
      data-blockcn-outline=""
      onMouseEnter={openPanel}
      onMouseLeave={scheduleClose}
      className="fixed top-1/2 end-3 z-20 hidden -translate-y-1/2 md:block"
    >
      {/* Marker rail — at most 20 short lines, top-level sections only */}
      <div
        className="flex h-[min(22rem,50vh)] w-5 cursor-default flex-col items-end justify-center gap-2 py-1"
        aria-hidden={open ? true : undefined}
      >
        {rail.map((item) => {
          const active = item.pos === markerActivePos;
          return (
            <span
              key={item.id}
              className={`block h-0.5 shrink-0 rounded-full transition-colors ${
                active ? "w-3.5 bg-foreground" : "w-2.5 bg-muted-foreground/40"
              }`}
            />
          );
        })}
      </div>

      {open && (
        <div
          role="dialog"
          aria-label={messages.headings}
          className="absolute top-1/2 end-full me-3 w-64 -translate-y-1/2 rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-2.5 py-2">
            <span className="text-xs font-medium text-muted-foreground">
              {messages.title}
            </span>
            <div
              className="flex items-center gap-0.5"
              role="group"
              aria-label={messages.levels}
            >
              {HEADING_LEVELS.map((level) => {
                const pressed = levels.includes(level);
                return (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={pressed}
                    aria-label={format(messages.levelLabel, { level })}
                    onClick={() => toggleLevel(level)}
                    className={`rounded-md px-1.5 py-0.5 text-xs font-medium transition-colors ${
                      pressed
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
                    }`}
                  >
                    {format(messages.levelShort, { level })}
                  </button>
                );
              })}
            </div>
          </div>
          <ScrollArea className="h-[min(20rem,50vh)] *:data-[slot=scroll-area-viewport]:scroll-smooth">
            {items.length === 0 ? (
              <p className="px-2.5 py-3 text-sm text-muted-foreground">
                {messages.empty}
              </p>
            ) : (
              <ul className="flex flex-col gap-0.5 p-2">
                {items.map((item) => {
                  const active = item.pos === activePos;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => scrollTo(currentPos(item))}
                        className={`w-full rounded-lg py-1.5 pe-2.5 text-start text-sm transition-colors ${depthPadding(item.depth)} ${
                          active
                            ? "bg-accent font-medium text-accent-foreground"
                            : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
                        }`}
                      >
                        <span className="line-clamp-2 wrap-break-word">
                          {item.untitled ? messages.untitled : item.text}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </ScrollArea>
        </div>
      )}
    </nav>
  );
}
