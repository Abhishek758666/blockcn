import { createContext, useContext } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";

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
