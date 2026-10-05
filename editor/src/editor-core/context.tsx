import { createContext, useContext } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";

type EditorContextValue = {
  editor: EditorInstance;
};

export const EditorContext = createContext<EditorContextValue | null>(null);

export function useEditorContext(): EditorInstance {
  const value = useContext(EditorContext);
  if (!value) {
    throw new Error("Editor parts must be rendered inside Editor.Root");
  }
  return value.editor;
}
