import { useEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { ScrollArea } from "@/components/editor/ui/scroll-area";

interface OutlineNavProps {
  editor: Editor;
}

interface OutlineItem {
  pos: number;
  text: string;
}

const MAX_MARKER_LINES = 20;
const SCROLL_OFFSET = 80;

function collectHeading1s(editor: Editor): OutlineItem[] {
  const items: OutlineItem[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "heading" && node.attrs.level === 1) {
      const text = node.textContent.trim();
      items.push({ pos, text: text || "Untitled" });
    }
  });
  return items;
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

/**
 * ChatGPT-style outline: compact marker lines on the right; hovering the
 * rail opens a scrollable popover with Heading 1 titles.
 */
export function OutlineNav({ editor }: OutlineNavProps) {
  const [items, setItems] = useState<OutlineItem[]>(() =>
    collectHeading1s(editor),
  );
  const [activePos, setActivePos] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rootRef = useRef<HTMLElement>(null);

  const markers = useMemo(
    () => sampleMarkers(items, MAX_MARKER_LINES),
    [items],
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

  useEffect(() => {
    const sync = () => setItems(collectHeading1s(editor));
    editor.on("update", sync);
    editor.on("selectionUpdate", sync);
    return () => {
      editor.off("update", sync);
      editor.off("selectionUpdate", sync);
    };
  }, [editor]);

  useEffect(() => {
    const updateActive = () => {
      if (items.length === 0) {
        setActivePos(null);
        return;
      }

      let current: number | null = items[0]?.pos ?? null;

      for (const item of items) {
        const dom = editor.view.nodeDOM(item.pos);
        if (!(dom instanceof HTMLElement)) continue;
        const top = dom.getBoundingClientRect().top;
        if (top <= SCROLL_OFFSET) current = item.pos;
        else break;
      }

      setActivePos(current);
    };

    updateActive();
    window.addEventListener("scroll", updateActive, { passive: true });
    window.addEventListener("resize", updateActive);
    editor.on("update", updateActive);

    return () => {
      window.removeEventListener("scroll", updateActive);
      window.removeEventListener("resize", updateActive);
      editor.off("update", updateActive);
    };
  }, [editor, items]);

  if (items.length === 0) return null;

  const scrollTo = (pos: number) => {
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
      .setTextSelection(pos + 1)
      .run();
  };

  const markerActivePos = (() => {
    if (activePos == null) return null;
    if (markers.some((m) => m.pos === activePos)) return activePos;
    const activeIdx = items.findIndex((i) => i.pos === activePos);
    if (activeIdx < 0) return null;
    let closest = markers[0]?.pos ?? null;
    for (const m of markers) {
      const idx = items.findIndex((i) => i.pos === m.pos);
      if (idx <= activeIdx) closest = m.pos;
    }
    return closest;
  })();

  return (
    <nav
      ref={rootRef}
      aria-label="Page outline"
      onMouseEnter={openPanel}
      onMouseLeave={scheduleClose}
      className="fixed top-1/2 right-3 z-20 hidden -translate-y-1/2 md:block"
    >
      {/* Marker rail — at most 20 short lines */}
      <div
        className="flex h-[min(22rem,50vh)] w-5 cursor-default flex-col items-end justify-center gap-2 py-1"
        aria-hidden={open ? true : undefined}
      >
        {markers.map((item) => {
          const active = item.pos === markerActivePos;
          return (
            <span
              key={`${item.pos}-${item.text}`}
              className={`block h-0.5 shrink-0 rounded-full transition-colors ${
                active ? "w-3.5 bg-foreground" : "w-2.5 bg-muted-foreground/40"
              }`}
            />
          );
        })}
      </div>

      {/* Hover panel — ChatGPT-style floating list */}
      {open && (
        <div
          role="dialog"
          aria-label="Headings"
          className="absolute top-1/2 right-full mr-3 w-56 -translate-y-1/2 rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
        >
          <ScrollArea className="h-[min(20rem,50vh)] *:data-[slot=scroll-area-viewport]:scroll-smooth">
            <ul className="flex flex-col gap-0.5 p-2">
              {items.map((item) => {
                const active = item.pos === activePos;
                return (
                  <li key={`${item.pos}-${item.text}`}>
                    <button
                      type="button"
                      onClick={() => scrollTo(item.pos)}
                      className={`w-full rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                        active
                          ? "bg-accent font-medium text-accent-foreground"
                          : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
                      }`}
                    >
                      <span className="line-clamp-2 wrap-break-word">
                        {item.text}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </ScrollArea>
        </div>
      )}
    </nav>
  );
}
