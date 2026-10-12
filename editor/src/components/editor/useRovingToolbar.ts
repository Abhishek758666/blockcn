import { useCallback, useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { useDirection } from "../../editor-core/direction";

const ITEM_SELECTOR = "button:not([disabled]), input:not([disabled]), select:not([disabled])";

/**
 * Roving tabindex for a `role="toolbar"`: one control is in the tab order
 * (the last one used), ←/→ move between controls (reversed in RTL), Home/End
 * jump to the ends, and Escape returns to the editor with its selection.
 * `focusToolbar()` (Alt+F10 in the editor) focuses it.
 *
 * Spread the result on the toolbar element.
 */
export function useRovingToolbar(editor: Editor) {
  const ref = useRef<HTMLDivElement | null>(null);
  const active = useRef(0);
  const dir = useDirection(editor);

  const items = useCallback(
    () => (ref.current ? [...ref.current.querySelectorAll<HTMLElement>(ITEM_SELECTOR)] : []),
    [],
  );

  // Toggles re-render on their own (useEditorState), so re-mark on DOM changes.
  const sync = useCallback(() => {
    const list = items();
    if (!list.length) return;
    active.current = Math.min(active.current, list.length - 1);
    list.forEach((item, index) => {
      item.setAttribute("data-toolbar-item", "");
      item.tabIndex = index === active.current ? 0 : -1;
    });
  }, [items]);

  const setRef = useCallback(
    (element: HTMLDivElement | null) => {
      ref.current = element;
      if (element) sync();
    },
    [sync],
  );

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(element, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [sync]);

  const focusAt = useCallback(
    (index: number) => {
      const list = items();
      if (!list.length) return;
      active.current = (index + list.length) % list.length;
      sync();
      list[active.current]?.focus();
    },
    [items, sync],
  );

  // Alt+F10 from the editor.
  const request = useEditorState({
    editor,
    selector: ({ editor: current }) => current.storage.editorCommands?.toolbarFocusRequest ?? 0,
  });
  const seen = useRef(request);
  useEffect(() => {
    if (request === seen.current) return;
    seen.current = request;
    focusAt(active.current);
  }, [request, focusAt]);

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      const list = items();
      const index = list.indexOf(event.target as HTMLElement);
      if (index < 0) return;
      const forward = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
      const back = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
      if (event.key === forward) focusAt(index + 1);
      else if (event.key === back) focusAt(index - 1);
      else if (event.key === "Home") focusAt(0);
      else if (event.key === "End") focusAt(list.length - 1);
      else if (event.key === "Escape") {
        if (!editor.isDestroyed) editor.commands.focus();
      }
      else return;
      event.preventDefault();
    },
    [dir, editor, focusAt, items],
  );

  const onFocus = useCallback(
    (event: { target: EventTarget }) => {
      const index = items().indexOf(event.target as HTMLElement);
      if (index < 0 || index === active.current) return;
      active.current = index;
      sync();
    },
    [items, sync],
  );

  return { ref: setRef, onKeyDown, onFocus };
}

/** Return focus to the editor (keeping its selection) when a popover or menu closes. */
export function focusEditorOnClose(editor: Editor) {
  return (event: Event) => {
    event.preventDefault();
    // A popover can close while the page unmounts, after the editor is gone.
    if (!editor.isDestroyed) editor.commands.focus();
  };
}
