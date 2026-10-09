"use client";

import type { JSONContent } from "@tiptap/core";
import { Editor } from "@/components/editor/Editor";
import { useEditor } from "@/components/editor/useEditor";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { mediaExtensions } from "@/components/editor/mediaExtensions";
import { MEDIA_SLASH_CATEGORY } from "@/components/editor/mediaSlashItems";
import { MediaToolbars } from "@/components/editor/MediaToolbars";
import { tableExtensions } from "@/components/editor/tableExtensions";
import { TABLE_SLASH_CATEGORY } from "@/components/editor/tableSlashItems";
import { TableToolbar } from "@/components/editor/TableToolbar";
import { excalidrawExtensions } from "@/components/editor/excalidrawExtensions";
import { EXCALIDRAW_SLASH_CATEGORY } from "@/components/editor/excalidrawSlashItems";

const extensions = [
  ...createEditorExtensions({
    slashCategories: [MEDIA_SLASH_CATEGORY, TABLE_SLASH_CATEGORY, EXCALIDRAW_SLASH_CATEGORY],
  }),
  ...mediaExtensions,
  ...tableExtensions,
  ...excalidrawExtensions,
];

const text = (value: string, marks?: JSONContent["marks"]): JSONContent =>
  marks ? { type: "text", text: value, marks } : { type: "text", text: value };

const PLAYGROUND_CONTENT: JSONContent = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [text("Try it — this is the real editor")] },
    {
      type: "paragraph",
      content: [
        text("Installed into this page from the blockcn registry. Type "),
        text("/", [{ type: "code" }]),
        text(" for blocks, "),
        text("select text", [{ type: "bold" }]),
        text(" to format it, or grab the handle on the left of a block to drag it."),
      ],
    },
    {
      type: "taskList",
      content: [
        { type: "taskItem", attrs: { checked: true }, content: [{ type: "paragraph", content: [text("Install with one shadcn command")] }] },
        { type: "taskItem", attrs: { checked: false }, content: [{ type: "paragraph", content: [text("Add a table or a whiteboard with /")] }] },
        { type: "taskItem", attrs: { checked: false }, content: [{ type: "paragraph", content: [text("Edit any block's source in your repo")] }] },
      ],
    },
    { type: "paragraph" },
  ],
};

export function HeroEditor() {
  const editor = useEditor({ extensions, content: PLAYGROUND_CONTENT, immediatelyRender: false });

  return (
    <Editor editor={editor}>
      <div className="mb-2 flex justify-end">
        <Editor.Export />
      </div>
      {/* The editor's own stylesheet assumes a full page (70vh); size it for the hero. */}
      <Editor.Frame className="[&_.notion-editor]:min-h-[18rem]">
        <Editor.Content />
        <Editor.Chrome>
          <Editor.SideMenu />
          <Editor.FormattingToolbar />
          <MediaToolbars />
          {editor && <TableToolbar editor={editor} />}
        </Editor.Chrome>
      </Editor.Frame>
    </Editor>
  );
}
