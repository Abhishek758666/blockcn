"use client";

import {
  Editor,
  ExportMenu,
  useEditor,
  createEditorExtensions,
  mediaExtensions,
  MEDIA_SLASH_CATEGORY,
  MediaToolbars,
  tableExtensions,
  TABLE_SLASH_CATEGORY,
  TableToolbar,
  excalidrawExtensions,
  EXCALIDRAW_SLASH_CATEGORY,
  type JSONContent,
} from "@blockcn/editor";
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

const PLAYGROUND_CONTENT: JSONContent = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 1 },
      content: [text("Type / for a block.")],
    },
    {
      type: "paragraph",
      content: [
        text("Blocks, tables, and a whiteboard — installed into your repo, not hidden in an SDK."),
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
  ],
};

export function HeroEditor() {
  const editor = useEditor({ extensions, content: PLAYGROUND_CONTENT, immediatelyRender: false });

  return (
    <Editor editor={editor}>
      <div className="sticky top-0 z-[99]">
        <div className="relative flex h-10 items-center border-b bg-background px-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <div className="flex items-center gap-[7px]" aria-hidden>
            <span className="size-3 rounded-full bg-[#ff5f57] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
            <span className="size-3 rounded-full bg-[#febc2e] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
            <span className="size-3 rounded-full bg-[#28c840] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
          </div>
        </div>
        <div className="flex items-center gap-2 border-b border-black/8 bg-background px-3 py-1.5 backdrop-blur-md ">
          <CopyCommand
            command={installCommand("editor-shell")}
            className="h-8 min-w-0 flex-1 rounded-md  bg-white px-3 py-0 shadow-[0_1px_0_rgba(0,0,0,0.04)] hover:border-black/15 hover:shadow-none dark:border-white/10 dark:bg-[#1c1c1e]"
          />
          <div className="shrink-0">
            <ExportMenu />
          </div>
        </div>
      </div>
      <Editor.Frame className="[&_.blockcn-editor]:min-h-[10rem] pt-10 min-w-full w-full [&_.blockcn-editor]:px-2 [&_.blockcn-editor]:pb-16 [&_.blockcn-editor>h1]:mt-4 pr-6">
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
