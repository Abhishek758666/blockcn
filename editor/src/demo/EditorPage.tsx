import type { ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { ModeToggle } from "@/components/mode-toggle";
import { Editor } from "@/components/editor/Editor";
import { ExportMenu } from "@/components/editor/ExportMenu";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { AskAI as AskAIExtension } from "@/editor-core/ai/AskAIExtension";
import { createMediaExtensions } from "@/components/editor/mediaExtensions";
import { createUploadFile } from "@/lib/mediaUpload";
import { MEDIA_SLASH_CATEGORY } from "@/components/editor/mediaSlashItems";
import { MediaToolbars } from "@/components/editor/MediaToolbars";
import { tableExtensions } from "@/components/editor/tableExtensions";
import { TABLE_SLASH_CATEGORY } from "@/components/editor/tableSlashItems";
import { TableToolbar } from "@/components/editor/TableToolbar";
import { excalidrawExtensions } from "@/components/editor/excalidrawExtensions";
import { EXCALIDRAW_SLASH_CATEGORY } from "@/components/editor/excalidrawSlashItems";
import { AI_SLASH_CATEGORY } from "@/components/editor/ai/aiSlashItems";
import { columnsExtensions, COLUMNS_SLASH_CATEGORY } from "@/components/editor/addons/columns";
import { mathExtensions, MATH_SLASH_CATEGORY } from "@/components/editor/addons/math";
import { mentionExtensions, MENTION_SLASH_CATEGORY } from "@/components/editor/addons/mentions";
import { tocExtensions, TOC_SLASH_CATEGORY } from "@/components/editor/addons/toc";
import { AskAI } from "@/components/editor/ai/AskAI";
import type { PartialMessages } from "@/editor-core/i18n/messages";
import type { TextDirection } from "@/editor-core/direction";

/** The demo app's editor: every addon, and the chrome around it. */
export const SLASH_CATEGORIES = [
  MEDIA_SLASH_CATEGORY,
  TABLE_SLASH_CATEGORY,
  EXCALIDRAW_SLASH_CATEGORY,
  AI_SLASH_CATEGORY,
  COLUMNS_SLASH_CATEGORY,
  MATH_SLASH_CATEGORY,
  MENTION_SLASH_CATEGORY,
  TOC_SLASH_CATEGORY,
];

// Set VITE_UPLOAD_URL=http://localhost:8001/api/upload (server with
// ENABLE_UPLOADS=true) to store files; otherwise they stay as object URLs.
// The server needs a Bearer token (VITE_UPLOAD_TOKEN, minted with
// `pnpm collab:token --upload`) unless UPLOADS_ALLOW_ANONYMOUS=true (dev).
// A real app fetches a short-lived token from its own backend in getHeaders.
const UPLOAD_URL = import.meta.env.VITE_UPLOAD_URL as string | undefined;
const UPLOAD_TOKEN = import.meta.env.VITE_UPLOAD_TOKEN as string | undefined;

export const ADDON_EXTENSIONS = [
  ...createMediaExtensions({
    uploadFile: UPLOAD_URL
      ? createUploadFile({
          endpoint: UPLOAD_URL,
          getHeaders: (): Record<string, string> =>
            UPLOAD_TOKEN ? { Authorization: `Bearer ${UPLOAD_TOKEN}` } : {},
        })
      : undefined,
  }),
  ...tableExtensions,
  ...excalidrawExtensions,
  AskAIExtension,
  ...columnsExtensions,
  ...mathExtensions,
  ...mentionExtensions,
  ...tocExtensions,
];

export const LOCAL_EXTENSIONS = [
  ...createEditorExtensions({ slashCategories: SLASH_CATEGORIES }),
  ...ADDON_EXTENSIONS,
];

// The Ask AI endpoint; without VITE_AI_URL the panel posts to /api/ai on this origin.
const AI_URL = import.meta.env.VITE_AI_URL as string | undefined;


export function EditorPage({
  editor,
  headerStart,
  messages,
  dir,
}: {
  editor: EditorInstance | null;
  headerStart?: ReactNode;
  /** Passed to Editor.Root. */
  messages?: PartialMessages;
  /** Reading direction; the demo sets it from `?dir=rtl`. */
  dir?: TextDirection;
}) {
  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-3xl">
        <Editor editor={editor} messages={messages} dir={dir}>
          <div className="mb-4 flex items-center justify-between gap-2">
            {headerStart ?? <span />}
            <div className="flex items-center gap-2">
              <ExportMenu />
              {/* The demo's theme switch, not editor chrome. */}
              <span data-i18n-ignore="">
                <ModeToggle />
              </span>
            </div>
          </div>
          <Editor.Frame>
            <Editor.Content />
            <Editor.Chrome>
              <Editor.SideMenu />
              <Editor.FormattingToolbar
                onAskAI={() => {
                  if (!editor) return;
                  const { from, to } = editor.state.selection;
                  editor.commands.openAskAI({ mode: "selection", from, to });
                }}
              />
              <MediaToolbars />
              <TableToolbar />
              <AskAI endpoint={AI_URL} />
            </Editor.Chrome>
          </Editor.Frame>
          <Editor.Outline />
        </Editor>
      </div>
    </div>
  );
}
