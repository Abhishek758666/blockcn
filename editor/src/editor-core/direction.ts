import { createContext, useCallback, useContext, useSyncExternalStore } from "react";
import type { Editor } from "@tiptap/core";

export type TextDirection = "ltr" | "rtl";

/** The `dir` passed to `Editor.Root`, or null to inherit from the document. */
export const DirectionContext = createContext<TextDirection | null>(null);

/**
 * The editor's reading direction: from the nearest `dir` attribute around the
 * editable element (Editor.Root sets one when given `dir`), else the
 * document's, else `ltr`.
 */
export function editorDirection(editor: Editor | null | undefined): TextDirection {
  const dom = editor && !editor.isDestroyed ? (editor.view.dom as HTMLElement | undefined) : undefined;
  const value =
    dom?.closest?.("[dir]")?.getAttribute("dir") ??
    (typeof document !== "undefined" ? document.documentElement.getAttribute("dir") : null);
  return value === "rtl" ? "rtl" : "ltr";
}

/**
 * Calls `onChange` when a `dir` attribute changes anywhere on the page, when
 * the editor mounts, and once on the next frame (EditorContent attaches the
 * editor's element after the first render). Returns an unsubscribe function.
 */
function subscribeToDirection(editor: Editor | null | undefined, onChange: () => void): () => void {
  if (typeof document === "undefined") return () => {};
  const observer = typeof MutationObserver === "undefined" ? null : new MutationObserver(onChange);
  observer?.observe(document.documentElement, { attributes: true, attributeFilter: ["dir"], subtree: true });
  const frame = typeof requestAnimationFrame === "undefined" ? null : requestAnimationFrame(onChange);
  editor?.on("mount", onChange);
  editor?.on("create", onChange);
  return () => {
    observer?.disconnect();
    if (frame !== null) cancelAnimationFrame(frame);
    editor?.off("mount", onChange);
    editor?.off("create", onChange);
  };
}

/**
 * `Editor.Root`'s `dir`, or the direction the editor inherits. Re-reads after
 * mount and when a `dir` attribute changes on the page.
 */
export function useDirection(editor?: Editor | null): TextDirection {
  const fromRoot = useContext(DirectionContext);
  const subscribe = useCallback((onChange: () => void) => subscribeToDirection(editor, onChange), [editor]);
  const inherited = useSyncExternalStore(
    subscribe,
    () => editorDirection(editor),
    () => "ltr" as TextDirection,
  );
  return fromRoot ?? inherited;
}
