import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { Editor } from "../../editor/src/components/editor/Editor.tsx";
import { useEditor, type UseEditorOptions } from "../../editor/src/components/editor/useEditor.ts";

type EditorView = ComponentType<{ editor: EditorInstance | null }>;
type Loader = () => Promise<{ default: EditorView }>;

/**
 * What `next/dynamic(loader, { ssr: false })` does: render nothing on the
 * server, then mount the editor after hydration. The docs page shows the
 * Next.js call; this file is the same boundary without importing `next`.
 */
export function clientOnly(loader: Loader): EditorView {
  return function ClientOnlyEditor(props) {
    const [Ready, setReady] = useState<EditorView | null>(null);
    useEffect(() => {
      let active = true;
      void loader().then((mod) => {
        if (active) setReady(() => mod.default);
      });
      return () => {
        active = false;
      };
    }, []);
    return Ready ? <Ready {...props} /> : <div data-editor-placeholder="" />;
  };
}

export const ClientEditor = clientOnly(() =>
  import("../../editor/src/components/editor/Editor.tsx").then((mod) => ({ default: mod.Editor })),
);

/** Read-only shell. Pass HTML from `savedDocumentHtml` until the client editor mounts. */
export function ReadOnlyDocument({ html, editor }: { html: string; editor: EditorInstance | null }): ReactNode {
  return editor ? <Editor editor={editor} /> : <article dangerouslySetInnerHTML={{ __html: html }} />;
}

export function useReadOnlyEditor(extensions: UseEditorOptions["extensions"]) {
  return useEditor({ extensions, content: "", editable: false });
}
