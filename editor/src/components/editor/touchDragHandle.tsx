"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/core";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import type { TopLevelBlock } from "../../editor-core/commands/blockCommands";
import { extendBlockSelectionTo } from "../../editor-core/selection/multiBlock";
import {
  TOUCH_DRAG_DELAY_MS,
  blocksToDrag,
  boundaryClientY,
  dropBoundary,
  idleTouchDrag,
  moveTopLevelBlocks,
  reduceTouchDrag,
  touchDragScroll,
  type TouchDragInput,
  type TouchDragState,
  type TouchPoint,
} from "../../editor-core/drag/touchDrag";

function scrollableAncestor(node: Element): HTMLElement {
  let current = node.parentElement;
  while (current) {
    const style = getComputedStyle(current);
    if (/(auto|scroll)/.test(style.overflowY) && current.scrollHeight > current.clientHeight) return current;
    current = current.parentElement;
  }
  return document.scrollingElement instanceof HTMLElement ? document.scrollingElement : document.documentElement;
}

function lineTop(editor: Editor, clientY: number, block: TopLevelBlock): number | null {
  const blocks = blocksToDrag(editor, block);
  const first = blocks[0];
  const last = blocks[blocks.length - 1];
  if (!first || !last) return null;
  const insert = dropBoundary(editor.view, clientY, { start: first.pos, end: last.end });
  if (insert == null) return null;
  const y = boundaryClientY(editor.view, insert);
  const frame = editor.view.dom.closest("[data-editor-frame]");
  if (y == null || !(frame instanceof HTMLElement)) return null;
  return y - frame.getBoundingClientRect().top;
}

function TouchDropLine({ editor, top }: { editor: Editor; top: number }) {
  const frame = editor.view.dom.closest("[data-editor-frame]");
  if (!(frame instanceof HTMLElement)) return null;
  return createPortal(
    <div
      aria-hidden="true"
      data-touch-drop=""
      className="pointer-events-none absolute start-4 end-4 z-20 h-0.5 -translate-y-1/2 bg-primary"
      style={{ top }}
    />,
    frame,
  );
}

/**
 * The touch grip. A long press drags the block; a tap opens the menu.
 * A move before the long press is left to the browser as a scroll.
 */
export function TouchGrip({
  editor,
  block,
  touch,
  menuOpen,
  label,
  className,
  children,
  onOpen,
}: {
  editor: Editor;
  block: TopLevelBlock | null;
  touch: boolean;
  menuOpen: boolean;
  label: string;
  className: string;
  children: ReactNode;
  onOpen: () => void;
}) {
  const drag = useRef<TouchDragState>(idleTouchDrag());
  const blockRef = useRef(block);
  // eslint-disable-next-line react-hooks/refs -- latest-value ref: written each render, read only in effects and event handlers
  blockRef.current = block;
  const point = useRef<TouchPoint | null>(null);
  const suppress = useRef(false);
  const timer = useRef<number | null>(null);
  const listen = useRef<(() => void) | null>(null);
  const [top, setTop] = useState<number | null>(null);
  const [phase, setPhase] = useState(() => idleTouchDrag().phase);

  const stopTimer = () => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  const stopListen = () => {
    listen.current?.();
    listen.current = null;
  };

  const apply = (event: TouchDragInput) => {
    const result = reduceTouchDrag(drag.current, event);
    drag.current = result.state;
    setPhase(result.state.phase);
    if (result.point) point.current = result.point;
    if (result.effect === "start" || result.effect === "move") {
      const current = blockRef.current;
      setTop(current && result.point ? lineTop(editor, result.point.y, current) : null);
    }
    if (result.effect === "drop" && result.point) {
      const current = blockRef.current;
      if (current) {
        const blocks = blocksToDrag(editor, current);
        const first = blocks[0];
        const last = blocks[blocks.length - 1];
        if (first && last) {
          const insert = dropBoundary(editor.view, result.point.y, { start: first.pos, end: last.end });
          if (insert != null) moveTopLevelBlocks(editor, blocks, insert);
        }
      }
      setTop(null);
    }
    if (result.effect === "cancel") setTop(null);
    if (result.state.phase === "idle") {
      stopTimer();
      stopListen();
    }
    return result;
  };

  useEffect(
    () => () => {
      stopTimer();
      stopListen();
    },
    [],
  );

  useEffect(() => {
    if (top == null) return;
    let frame = 0;
    const tick = () => {
      const current = point.current;
      if (current && drag.current.phase === "dragging") {
        const scroller = scrollableAncestor(editor.view.dom);
        const bounds = scroller.getBoundingClientRect();
        const delta = touchDragScroll(current.y, bounds.top, bounds.bottom);
        if (delta) scroller.scrollTop += delta;
        const held = blockRef.current;
        if (held) {
          const next = lineTop(editor, current.y, held);
          setTop((currentTop) => (currentTop === next ? currentTop : next));
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [editor, top]);

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!touch || event.button !== 0 || !editor.isEditable || isEditorLocked(editor)) return;
    const id = event.pointerId;
    const target = event.currentTarget;
    const started = apply({ type: "down", pointerId: id, point: { x: event.clientX, y: event.clientY }, time: performance.now() });
    if (started.state.phase !== "pending" || started.state.pointerId !== id) return;
    stopListen();
    const move = (pointer: PointerEvent) => {
      if (drag.current.pointerId !== pointer.pointerId) return;
      if (drag.current.phase === "dragging") pointer.preventDefault();
      apply({
        type: "move",
        pointerId: pointer.pointerId,
        point: { x: pointer.clientX, y: pointer.clientY },
        time: performance.now(),
      });
    };
    const end = (pointer: PointerEvent) => {
      if (drag.current.pointerId !== pointer.pointerId) return;
      apply({ type: "up", pointerId: pointer.pointerId, time: performance.now() });
    };
    const cancel = (pointer: PointerEvent) => {
      if (drag.current.pointerId !== pointer.pointerId) return;
      apply({ type: "cancel", pointerId: pointer.pointerId });
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", cancel);
    listen.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", cancel);
    };
    stopTimer();
    timer.current = window.setTimeout(() => {
      const result = apply({ type: "tick", pointerId: id, time: performance.now() });
      if (result.effect === "start") {
        suppress.current = true;
        try {
          target.setPointerCapture(id);
        } catch {
          // The pointer was released before the long press completed.
        }
      }
    }, TOUCH_DRAG_DELAY_MS);
  };

  return (
    <>
      <button
        type="button"
        className={`${className}${top != null ? " touch-none" : ""}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={label}
        data-touch-drag={phase}
        onPointerDown={onPointerDown}
        onContextMenu={(event) => {
          if (touch) event.preventDefault();
        }}
        onMouseDown={(event) => {
          if (!touch && !event.shiftKey) return;
          event.preventDefault();
        }}
        onClick={(event) => {
          if (suppress.current) {
            suppress.current = false;
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          if (event.shiftKey && block) {
            event.preventDefault();
            extendBlockSelectionTo(editor, block);
            return;
          }
          onOpen();
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          onOpen();
        }}
      >
        {children}
      </button>
      {top != null ? <TouchDropLine editor={editor} top={top} /> : null}
    </>
  );
}
