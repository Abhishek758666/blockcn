import { cloneElement, isValidElement, type ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { ModeToggle } from "@/components/mode-toggle";
import { Editor } from "@/components/editor/Editor";
import { ExportMenu } from "@/components/editor/ExportMenu";
import { CommentsLayer } from "@/components/editor/comments/CommentsLayer";
import { CommentsSidebar } from "@/components/editor/comments/CommentsSidebar";
import { HistoryPanel } from "@/components/editor/versions/HistoryPanel";
import { SuggestionCards } from "@/components/editor/suggestions/SuggestionCards";
import { SuggestionModeToggle } from "@/components/editor/suggestions/SuggestionModeToggle";
import { createBlockcnEditor } from "@/components/editor/preset";
import { demoAddons } from "@/demo/addons";
import { DemoBar } from "@/demo/DemoBar";
import type { PartialMessages } from "@/editor-core/i18n/messages";
import type { TextDirection } from "@/editor-core/direction";

const kit = createBlockcnEditor({ addons: demoAddons() });
export const LOCAL_EXTENSIONS = kit.extensions;

export function EditorPage({
  editor,
  headerStart,
  messages,
  dir,
  chrome = kit.chrome,
  storageId = "local",
  comments = true,
}: {
  editor: EditorInstance | null;
  headerStart?: ReactNode;
  messages?: PartialMessages;
  dir?: TextDirection;
  chrome?: ReactNode[];
  /** localStorage key for this document. Rooms use the room id. */
  storageId?: string;
  /** The comments add-on is installed: show its popover and sidebar. */
  comments?: boolean;
}) {
  const ask = () => editor?.commands.openAskAI({ mode: "selection", from: editor.state.selection.from, to: editor.state.selection.to });
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Editor editor={editor} messages={messages} dir={dir}>
        <header className="z-30 border-b bg-background/80 backdrop-blur-md sm:sticky sm:top-0">
          <div className="mx-auto flex min-h-14 max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
            <div data-i18n-ignore="" className="flex items-center gap-2 select-none">
              <BrandMark />
              <span className="font-semibold tracking-tight">blockcn</span>
              <span className="hidden rounded-full border px-2 py-0.5 text-[0.7rem] text-muted-foreground sm:inline">Playground</span>
            </div>
            {headerStart ? <div className="min-w-0">{headerStart}</div> : null}
            <div className="ms-auto flex flex-wrap items-center gap-1.5">
              <SuggestionModeToggle />
              <HistoryPanel />
              <ExportMenu />
              <span data-i18n-ignore=""><ModeToggle /></span>
            </div>
          </div>
        </header>

        <div data-i18n-ignore="" className="mx-auto max-w-5xl px-4 pt-4">
          <DemoBar editor={editor} storageId={storageId} />
        </div>

        <main className="mx-auto max-w-5xl px-2 pt-8 pb-24 sm:px-4">
          {/* The sidebar never changes the editor column: beside it from 2xl, below it otherwise. */}
          <div className="relative mx-auto max-w-3xl">
            <div className="min-w-0">
              <Editor.Frame>
                <Editor.Content />
                <Editor.Chrome>
                  <Editor.SideMenu />
                  <Editor.FormattingToolbar onAskAI={ask} />
                  {chrome.map((node, index) => (isValidElement(node) ? cloneElement(node, { key: index }) : node))}
                </Editor.Chrome>
              </Editor.Frame>
              <Editor.Outline />
              <Editor.Stats className="mt-10 border-t pt-3 ps-14" />
            </div>
            {comments ? (
              <>
                <CommentsLayer />
                <CommentsSidebar className="mt-8 2xl:absolute 2xl:start-full 2xl:top-0 2xl:ms-8 2xl:mt-0 2xl:w-80" />
              </>
            ) : (
              <SuggestionCards className="mt-8" />
            )}
          </div>
        </main>
      </Editor>
    </div>
  );
}

/** A small block-grid mark for the demo header. */
function BrandMark() {
  return (
    <span aria-hidden className="grid size-6 grid-cols-2 gap-0.5 rounded-md bg-primary p-1">
      <span className="rounded-[2px] bg-primary-foreground" />
      <span className="rounded-[2px] bg-primary-foreground/50" />
      <span className="rounded-[2px] bg-primary-foreground/50" />
      <span className="rounded-[2px] bg-primary-foreground" />
    </span>
  );
}
