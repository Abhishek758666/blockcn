"use client";

import { createContext, useContext } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";

type EditorContextValue = {
  editor: EditorInstance;
};

export const EditorContext = createContext<EditorContextValue | null>(null);

/** The editor passed in, or the one from the surrounding `Editor`. */
export function useEditorContext(override?: EditorInstance): EditorInstance {
  const value = useContext(EditorContext);
  const editor = override ?? value?.editor;
  if (!editor) {
    throw new Error("Editor parts must be rendered inside Editor.Root");
  }
  return editor;
}

/** Editable and not locked: the only state in which a block's own controls (menus, handles) show. */
export function useCanEdit(editor: EditorInstance): boolean {
  return useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable && !isEditorLocked(current),
  });
}
