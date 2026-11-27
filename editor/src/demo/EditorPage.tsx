import { cloneElement, isValidElement, memo, type ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { RotateCcw } from "lucide-react";
import { ModeToggle } from "@/components/mode-toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Editor } from "@/components/editor/Editor";
import { ExportMenu } from "@/components/editor/ExportMenu";
import { CommentsLayer } from "@/components/editor/comments/CommentsLayer";
import { CommentsSidebar } from "@/components/editor/comments/CommentsSidebar";
import { HistoryPanel } from "@/components/editor/versions/HistoryPanel";
import { SuggestionCards } from "@/components/editor/suggestions/SuggestionCards";
import { SuggestionModeToggle } from "@/components/editor/suggestions/SuggestionModeToggle";
import { createBlockcnEditor } from "@/components/editor/preset";
import { DEMO_EDITOR_CONTENT, startBelowCover } from "@/demo/starterContent";
import { demoAddons } from "@/demo/addons";
import { DemoBar } from "@/demo/DemoBar";
import type { PartialMessages } from "@/editor-core/i18n/messages";
import type { TextDirection } from "@/editor-core/direction";

const kit = createBlockcnEditor({ addons: demoAddons() });
export const LOCAL_EXTENSIONS = kit.extensions;

/**
 * Memoized: the page above it re-renders when the autosave status changes (as a
 * typing burst starts and ends), and none of these props change with it.
 */
export const EditorPage = memo(function EditorPage({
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
  const reset = () => {
    editor?.commands.setContent(DEMO_EDITOR_CONTENT);
    startBelowCover(editor);
  };
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Editor editor={editor} messages={messages} dir={dir}>
        <div className="mx-auto grid max-w-[1440px] gap-x-10 px-4 lg:grid-cols-[232px_minmax(0,1fr)] xl:grid-cols-[232px_minmax(0,1fr)_280px]">
          <aside
            className="z-30 -mx-4 flex flex-wrap items-center gap-3 border-b bg-background px-4 py-3 lg:sticky lg:top-0 lg:mx-0 lg:h-screen lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-7 lg:overflow-y-auto lg:border-e lg:border-b-0 lg:bg-transparent lg:py-6 lg:pe-6 lg:ps-0"
          >
            <h2 data-i18n-ignore="" className="sr-only">Playground controls</h2>
            <div data-i18n-ignore="" className="flex items-center gap-2 select-none">
              <BrandMark />
              <span className="font-semibold tracking-tight">blockcn</span>
              <span className="rounded-full border px-2 py-0.5 text-[0.7rem] whitespace-nowrap text-muted-foreground">
                Playground
              </span>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-7">
              <SidebarSection title="Mode">
                <SuggestionModeToggle className="w-fit lg:w-full [&>button]:flex-1" />
              </SidebarSection>

              <SidebarSection title="Document">
                <div className="flex items-center gap-1">
                  <ExportMenu iconOnly />
                  <HistoryPanel iconOnly />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={reset}
                        data-i18n-ignore=""
                        aria-label="Reset document"
                        className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-background transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        <RotateCcw className="size-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent data-i18n-ignore="">Reset document</TooltipContent>
                  </Tooltip>
                </div>
              </SidebarSection>

              <SidebarSection title="Appearance">
                <div className="flex items-center gap-3 lg:justify-between lg:rounded-md lg:border lg:px-3 lg:py-1.5">
                  <span data-i18n-ignore="" className="hidden text-sm font-medium lg:inline">Theme</span>
                  <span data-i18n-ignore=""><ModeToggle /></span>
                </div>
              </SidebarSection>

              <DemoBar editor={editor} storageId={storageId} />
            </div>
          </aside>

          <main className="min-w-0 pt-8 pb-24 lg:pt-10">
            {headerStart ? (
              <div className="sticky top-0 z-20 mx-auto mb-4 flex max-w-3xl flex-wrap items-center gap-3 border-b bg-background/90 py-2 backdrop-blur-md">
                {headerStart}
              </div>
            ) : null}
            {/* <p data-i18n-ignore="" className="mx-auto mb-8 max-w-3xl rounded-lg border bg-muted/40 px-4 py-2.5 text-sm text-muted-foreground">
              Press <kbd className="rounded border bg-background px-1 font-mono text-xs">/</kbd> for blocks, select text
              to format it, and drag the handle to move blocks. Your edits stay in this browser.
            </p> */}
            <div className="relative mx-auto max-w-3xl">
              <Editor.Frame>
                <Editor.Content />
                <Editor.Chrome>
                  <Editor.SideMenu />
                  <Editor.FormattingToolbar onAskAI={ask} />
                  {chrome.map((node, index) => (isValidElement(node) ? cloneElement(node, { key: index }) : node))}
                </Editor.Chrome>
              </Editor.Frame>
              <div className="xl:[&>*]:end-[calc(max(0px,(100vw-1440px)/2)+16px+280px+12px)]">
                <Editor.Outline />
              </div>
              {comments ? <CommentsLayer /> : null}
            </div>
          </main>

          <aside
            className="pb-16 lg:col-start-2 xl:col-start-3 xl:row-start-1 xl:sticky xl:top-0 xl:flex xl:h-screen xl:flex-col xl:gap-6 xl:overflow-y-auto xl:border-s xl:py-10 xl:ps-6"
          >
            {comments ? <CommentsSidebar /> : <SuggestionCards />}
            <Editor.Stats className="mt-8 border-t pt-3 xl:mt-auto" />
          </aside>
        </div>
      </Editor>
    </div>
  );
});

function SidebarSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 data-i18n-ignore="" className="text-xs font-medium tracking-wide text-muted-foreground uppercase max-lg:sr-only">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The 2×2 block mark used on the playground. */
function BrandMark() {
  return (
    <svg aria-hidden xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="6" fill="var(--primary)" />
      <g fill="var(--primary-foreground, #fff)">
        <rect x="4" y="4" width="7" height="7" rx="2" />
        <rect x="13" y="4" width="7" height="7" rx="2" fillOpacity={0.5} />
        <rect x="4" y="13" width="7" height="7" rx="2" fillOpacity={0.5} />
        <rect x="13" y="13" width="7" height="7" rx="2" />
      </g>
    </svg>
  );
}
