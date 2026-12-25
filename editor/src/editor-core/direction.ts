import type { Editor } from "@tiptap/core";

export type TextDirection = "ltr" | "rtl";

/**
 * The editor's reading direction: from the nearest `dir` attribute around the
 * editable element (Editor.Root sets one when given `dir`), else the
 * document's, else `ltr`.
 */
export function editorDirection(editor: Editor | null | undefined): TextDirection {
  // `view` throws until EditorContent mounts the editor, including a remount.
  const mounted = editor && !editor.isDestroyed && editor.isInitialized ? editor : null;
  const dom = mounted ? (mounted.view.dom as HTMLElement | undefined) : undefined;
  const value =
    dom?.closest?.("[dir]")?.getAttribute("dir") ??
    (typeof document !== "undefined" ? document.documentElement.getAttribute("dir") : null);
  return value === "rtl" ? "rtl" : "ltr";
}
