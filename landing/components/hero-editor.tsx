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
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "../../editor/src/components/editor/icons";
import { CopyCommand } from "./copy-command";
import { installCommand } from "@/lib/registry";
import { PLAYGROUND_URL } from "@/lib/site";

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

type HeroEditorInstance = ReturnType<typeof useEditor>;

/**
 * True once the document's last block reaches the bottom of the window.
 * The hero never scrolls, so past that point the rest is clipped and we
 * point people at the playground instead.
 */
function useContentOverflow(editor: HeroEditorInstance) {
  const windowRef = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const box = windowRef.current;
    if (!editor || !box) return;

    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const last = box.querySelector(".blockcn-editor")?.lastElementChild;
        if (!last) return setOverflowing(false);
        setOverflowing(last.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom);
      });
    };

    // Size changes cover images loading and the window resizing; `update` covers typing.
    const resize = new ResizeObserver(measure);
    resize.observe(box);
    const content = box.querySelector(".blockcn-editor");
    if (content) resize.observe(content);
    editor.on("update", measure);
    measure();

    // Browsers scroll the page to follow the caret as you type. Here the caret
    // can sit in the clipped part, so put the page back where it was. The hold
    // outlasts the page's smooth scrolling (globals.css), which animates that jump.
    let pinned: number | null = null;
    let release: ReturnType<typeof setTimeout> | undefined;
    const pin = () => {
      pinned ??= window.scrollY;
      clearTimeout(release);
      release = setTimeout(() => (pinned = null), 400);
    };
    const restore = () => {
      if (pinned !== null && window.scrollY !== pinned) window.scrollTo({ top: pinned, behavior: "instant" });
    };
    box.addEventListener("keydown", pin, true);
    box.addEventListener("beforeinput", pin, true);
    window.addEventListener("scroll", restore, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(release);
      resize.disconnect();
      editor.off("update", measure);
      box.removeEventListener("keydown", pin, true);
      box.removeEventListener("beforeinput", pin, true);
      window.removeEventListener("scroll", restore);
    };
  }, [editor]);

  return { windowRef, overflowing };
}

function PlaygroundNotice() {
  return (
    <div
      role="status"
      data-hero-overflow-notice=""
      className="pointer-events-none absolute inset-x-0 bottom-0 z-[60] flex justify-center bg-gradient-to-t from-card via-card/90 to-transparent px-4 pt-16 pb-5"
    >
      <div className="pointer-events-auto flex max-w-full items-center gap-3 rounded-xl border bg-background/95 py-2 ps-4 pe-2 text-sm shadow-lg shadow-black/5 backdrop-blur-md dark:shadow-black/40">
        <span className="text-muted-foreground">
          <span className="font-medium text-foreground">Out of room.</span> Keep writing in the playground.
        </span>
        <a
          href={PLAYGROUND_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          Open playground
          <ArrowUpRight className="size-3.5" aria-hidden />
        </a>
      </div>
    </div>
  );
}

export function HeroEditor() {
  const editor = useEditor({
    extensions,
    content: PLAYGROUND_CONTENT,
    immediatelyRender: false,
    // The hero is a fixed window: never scroll the page toward a clipped caret.
    editorProps: { handleScrollToSelection: () => true },
  });
  const { windowRef, overflowing } = useContentOverflow(editor);

  return (
    <Editor editor={editor}>
      <div className="relative z-[99] shrink-0">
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
      {/* Fills the rest of the parent exactly; clipped, never scrolled */}
      <div ref={windowRef} className="relative min-h-0 flex-1 overflow-clip">
        <Editor.Frame className="flex h-full min-w-full w-full flex-col pt-10 pr-6 [&>div:has(>.blockcn-editor)]:flex-1 [&_.blockcn-editor]:min-h-full! [&_.blockcn-editor]:px-2 [&_.blockcn-editor]:pb-6 [&_.blockcn-editor>h1]:mt-4">
          <Editor.Content />
          <Editor.Chrome>
            <Editor.SideMenu />
            <Editor.FormattingToolbar />
            <MediaToolbars />
            {editor && <TableToolbar editor={editor} />}
          </Editor.Chrome>
        </Editor.Frame>
        {overflowing && <PlaygroundNotice />}
      </div>
    </Editor>
  );
}
