import { createContext, useContext } from "react";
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

/** `Editor.Root`'s `dir`, or the direction the editor inherits. */
export function useDirection(editor?: Editor | null): TextDirection {
  return useContext(DirectionContext) ?? editorDirection(editor);
}
