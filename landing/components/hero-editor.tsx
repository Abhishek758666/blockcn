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
import { CopyCommand } from "./copy-command";
import { installCommand } from "@/lib/registry";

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

const task = (label: string, checked: boolean): JSONContent => ({
  type: "taskItem",
  attrs: { checked },
  content: [{ type: "paragraph", content: [text(label)] }],
});

const cell = (value: string, header = false): JSONContent => ({
  type: header ? "tableHeader" : "tableCell",
  content: [{ type: "paragraph", content: [text(value)] }],
});

const PLAYGROUND_CONTENT: JSONContent = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 1 },
      content: [text("A page you can actually edit")],
    },
    {
      type: "paragraph",
      content: [
        text("Blocks, tables, and a whiteboard — installed into your repo, not hidden in an SDK.", [
          { type: "italic" },
        ]),
      ],
    },
    {
      type: "paragraph",
      content: [
        text("Type "),
        text("/", [{ type: "code" }]),
        text(" for a block, select text to format it, or drag the handle to reorder."),
      ],
    },
    {
      type: "heading",
      attrs: { level: 2 },
      content: [text("This week")],
    },
    {
      type: "taskList",
      content: [
        task("Slash menu, drag handle, and formatting toolbar", true),
        task("Tables with a row and column toolbar", true),
        task("Ask AI — bring your own model", false),
        task("Live cursors over Yjs", false),
      ],
    },
    {
      type: "heading",
      attrs: { level: 2 },
      content: [text("Roadmap")],
    },
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [cell("Block", true), cell("What it does", true), cell("Status", true)],
        },
        {
          type: "tableRow",
          content: [cell("Editor"), cell("Pages, lists, slash menu"), cell("Ready")],
        },
        {
          type: "tableRow",
          content: [cell("Tables"), cell("Resize columns, add rows"), cell("Ready")],
        },
        {
          type: "tableRow",
          content: [cell("Ask AI"), cell("Rewrite in place, your model"), cell("Add-on")],
        },
      ],
    },
    {
      type: "blockquote",
      content: [
        {
          type: "paragraph",
          content: [
            text(
              "Not a dependency. The schema, the drag handle, and the chrome land in your repo — then you change them."
            ),
          ],
        },
      ],
    },
    {
      type: "heading",
      attrs: { level: 2 },
      content: [text("Try it")],
    },
    {
      type: "paragraph",
      content: [
        text("Insert a whiteboard or an image with "),
        text("/", [{ type: "code" }]),
        text(". Select a sentence for the formatting toolbar. Drag a block to move it."),
      ],
    },
  ],
};

export function HeroEditor() {
  const editor = useEditor({ extensions, content: PLAYGROUND_CONTENT, immediatelyRender: false });

  return (
    <Editor editor={editor}>
      <div className="sticky top-0 z-20">
        <div className="relative flex h-10 items-center border-b border-black/10 bg-primary px-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] dark:border-white/10 dark:bg-[#3a3a3c] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <div className="flex items-center gap-[7px]" aria-hidden>
            <span className="size-3 rounded-full bg-[#ff5f57] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
            <span className="size-3 rounded-full bg-[#febc2e] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
            <span className="size-3 rounded-full bg-[#28c840] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
          </div>
          <p className="pointer-events-none text-white absolute inset-x-14 truncate text-center text-[13px] font-medium tracking-tight text-neutral-800 dark:text-neutral-100">
            Playground
          </p>
        </div>
        <div className="flex items-center gap-2 border-b border-black/8 bg-[#f6f6f6]/95 px-3 py-1.5 backdrop-blur-md dark:border-white/10 dark:bg-[#2c2c2e]/95">
          <CopyCommand
            command={installCommand("editor-shell")}
            className="h-8 min-w-0 flex-1 rounded-md border-black/10 bg-white px-3 py-0 shadow-[0_1px_0_rgba(0,0,0,0.04)] hover:border-black/15 hover:shadow-none dark:border-white/10 dark:bg-[#1c1c1e]"
          />
          <div className="shrink-0">
            <Editor.Export />
          </div>
        </div>
      </div>
      <Editor.Frame className="[&_.notion-editor]:min-h-[18rem] [&_.notion-editor]:px-2 [&_.notion-editor]:pb-16 [&_.notion-editor>h1]:mt-4 pr-6">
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
