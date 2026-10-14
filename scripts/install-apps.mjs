/** Sample apps the registry install check renders. */
export const MATH_APP = `"use client";

import { Editor } from "@/components/editor/Editor";
import { useEditor, DEFAULT_EDITOR_CONTENT } from "@/components/editor/useEditor";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { mathExtensions, MATH_SLASH_CATEGORY } from "@/components/editor/addons/math";

const extensions = [
  ...createEditorExtensions({ slashCategories: [MATH_SLASH_CATEGORY] }),
  ...mathExtensions,
];

export function BlockEditor() {
  const editor = useEditor({ extensions, content: DEFAULT_EDITOR_CONTENT });
  return (
    <Editor editor={editor}>
      <Editor.Frame>
        <Editor.Content />
        <Editor.Chrome />
      </Editor.Frame>
    </Editor>
  );
}
`;

export const FULL_APP = `"use client";

import { useEffect } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Editor } from "@/components/editor/Editor";
import { useEditor, DEFAULT_EDITOR_CONTENT } from "@/components/editor/useEditor";
import { useAutosave } from "@/components/editor/useAutosave";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { mediaExtensions } from "@/components/editor/mediaExtensions";
import { MEDIA_SLASH_CATEGORY } from "@/components/editor/mediaSlashItems";
import { MediaToolbars } from "@/components/editor/MediaToolbars";
import { tableExtensions } from "@/components/editor/tableExtensions";
import { TABLE_SLASH_CATEGORY } from "@/components/editor/tableSlashItems";
import { TableToolbar } from "@/components/editor/TableToolbar";
import { excalidrawExtensions } from "@/components/editor/excalidrawExtensions";
import { EXCALIDRAW_SLASH_CATEGORY } from "@/components/editor/excalidrawSlashItems";
import { mathExtensions, MATH_SLASH_CATEGORY } from "@/components/editor/addons/math";
import { createColumnsExtensions, COLUMNS_SLASH_CATEGORY } from "@/components/editor/addons/columns";
import { createMentionExtensions, mentionSlashCategory } from "@/components/editor/addons/mentions";
import { createTocExtensions, TOC_SLASH_CATEGORY } from "@/components/editor/addons/toc";
import { ExportMenu } from "@/components/editor/ExportMenu";
import { AskAI as AskAIExtension } from "@/editor-core/ai/AskAIExtension";
import { AskAI } from "@/components/editor/ai/AskAI";
import { aiSlashItems } from "@/components/editor/ai/aiSlashItems";

const extensions = [
  ...createEditorExtensions({
    slashCategories: [
      MEDIA_SLASH_CATEGORY,
      TABLE_SLASH_CATEGORY,
      EXCALIDRAW_SLASH_CATEGORY,
      MATH_SLASH_CATEGORY,
      COLUMNS_SLASH_CATEGORY,
      mentionSlashCategory(),
      TOC_SLASH_CATEGORY,
      aiSlashItems(),
    ],
  }),
  ...mediaExtensions,
  ...tableExtensions,
  ...excalidrawExtensions,
  ...mathExtensions,
  ...createColumnsExtensions(),
  ...createMentionExtensions({ fetchMentions: async () => [{ id: "ada", label: "Ada" }] }),
  ...createTocExtensions(),
  AskAIExtension,
];

export function BlockEditor() {
  const editor = useEditor({ extensions, content: DEFAULT_EDITOR_CONTENT });
  const autosave = useAutosave(editor, async () => {});
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("collab")) return;
    void import("@/components/editor/collaboration/useCollaboration").then((mod) => {
      void mod.useCollaboration;
    });
  }, []);
  return (
    <TooltipProvider>
      <p>{autosave.status}</p>
      <Editor editor={editor} dir="ltr" messages={{ toolbar: { bold: "Fett" } }}>
        <Editor.Frame>
          <Editor.Content />
          <Editor.Chrome>
            <Editor.SideMenu />
            <Editor.FormattingToolbar />
            <MediaToolbars />
            <TableToolbar />
            <ExportMenu />
            <AskAI />
          </Editor.Chrome>
        </Editor.Frame>
        <Editor.Outline />
      </Editor>
    </TooltipProvider>
  );
}
`;

