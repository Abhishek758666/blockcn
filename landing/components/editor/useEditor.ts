import { useEffect, type DependencyList } from "react";
import {
  useEditor as useTiptapEditor,
  type UseEditorOptions as TiptapUseEditorOptions,
} from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import { editorExtensions } from "@/editor-core/schema/extensions";
import { DEFAULT_EDITOR_CONTENT } from "@/editor-core/schema/demoContent";

export { DEFAULT_EDITOR_CONTENT };

export type UseEditorOptions = TiptapUseEditorOptions;

function mergeEditorOptions(
  base: UseEditorOptions,
  override: UseEditorOptions = {},
): UseEditorOptions {
  return {
    ...base,
    ...override,
    editorProps: {
      ...base.editorProps,
      ...override.editorProps,
      attributes: {
        class: "notion-editor",
        ...base.editorProps?.attributes,
        ...override.editorProps?.attributes,
      },
    },
  };
}

const DEFAULT_OPTIONS: UseEditorOptions = {
  extensions: editorExtensions,
  content: DEFAULT_EDITOR_CONTENT,
  editable: true,
  editorProps: {
    attributes: {
      class: "notion-editor",
    },
  },
};

/**
 * Create a Tiptap editor with this project's default schema. Call this
 * outside the UI so extensions, content, and editable can be swapped
 * per consumer.
 */
export function useEditor(
  options: UseEditorOptions = {},
  deps?: DependencyList,
): Editor | null {
  const merged = mergeEditorOptions(DEFAULT_OPTIONS, options);
  const editable = merged.editable ?? true;
  const editor = useTiptapEditor(merged, deps ?? [merged.extensions]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
  }, [editor, editable]);

  return editor;
}

/**
 * Bind defaults once at module scope, then use the returned hook in any
 * component.
 *
 * @example
 * const useReadonlyEditor = createUseEditor({ editable: false });
 */
export function createUseEditor(preset: UseEditorOptions = {}) {
  return function useConfiguredEditor(
    options: UseEditorOptions = {},
    deps?: DependencyList,
  ) {
    return useEditor(mergeEditorOptions(preset, options), deps);
  };
}
