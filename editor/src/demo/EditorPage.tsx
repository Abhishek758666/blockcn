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
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      {/* The sidebar never changes the editor column: beside it from 2xl, below it otherwise. */}
      <div className="relative mx-auto max-w-3xl">
        <Editor editor={editor} messages={messages} dir={dir}>
          <div className="min-w-0">
            <div className="mb-4 flex w-full min-w-0 flex-col gap-2">
              {headerStart}
              <div className="flex w-full min-w-0 flex-wrap items-center gap-2">
                <span data-i18n-ignore="" className="contents">
                  <DemoBar editor={editor} storageId={storageId} />
                </span>
                <ExportMenu />
                <HistoryPanel />
                <SuggestionModeToggle />
                <span data-i18n-ignore=""><ModeToggle /></span>
              </div>
            </div>
            <Editor.Frame>
              <Editor.Content />
              <Editor.Chrome>
                <Editor.SideMenu />
                <Editor.FormattingToolbar onAskAI={ask} />
                {chrome.map((node, index) => (isValidElement(node) ? cloneElement(node, { key: index }) : node))}
              </Editor.Chrome>
            </Editor.Frame>
            <Editor.Outline />
            <Editor.Stats className="mt-3" />
          </div>
          {comments ? (
            <>
              <CommentsLayer />
              <CommentsSidebar className="mt-8 2xl:absolute 2xl:start-full 2xl:top-0 2xl:ms-8 2xl:mt-0 2xl:w-80" />
            </>
          ) : (
            <SuggestionCards className="mt-8" />
          )}
        </Editor>
      </div>
    </div>
  );
}
