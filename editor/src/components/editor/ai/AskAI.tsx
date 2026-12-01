"use client";

import { lazy, Suspense, useState } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { useEditorContext } from "../../../components/editor/editorContext";
import type { AskAIPanelProps } from "./AskAIPanel";
import { loadMarkdownManager } from "../../../editor-core/markdown/manager";

// The panel (and its Markdown preview) downloads the first time Ask AI opens.
const AskAIPanel = lazy(() => import("./AskAIPanel").then((module) => ({ default: module.AskAIPanel })));

/** Ask AI panel. `editor` overrides the `Editor` context. Loaded on first open. */
export function AskAI({ editor, ...props }: Omit<AskAIPanelProps, "editor"> & { editor?: Editor }) {
  const resolved = useEditorContext(editor);
  const open = useEditorState({
    editor: resolved,
    selector: ({ editor: current }) => Boolean(current.storage.askAI?.open),
  });
  const [used, setUsed] = useState(false);
  if (open && !used) setUsed(true);
  if (open) void loadMarkdownManager();
  if (!used && !open) return null;
  return (
    <Suspense fallback={null}>
      <AskAIPanel editor={resolved} {...props} />
    </Suspense>
  );
}
