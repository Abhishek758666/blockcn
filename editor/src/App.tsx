import { useMemo, useState, type ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { ModeToggle } from "@/components/mode-toggle";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Editor } from "@/components/editor/Editor";
import { DEFAULT_EDITOR_CONTENT, useEditor } from "@/components/editor/useEditor";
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
import {
  useCollaboration,
  useSeedCollaborativeContent,
  type CollaborationSession,
  type UseCollaborationResult,
} from "@/components/editor/collaboration/useCollaboration";
import {
  createCollaborationExtensions,
  createRandomCollaborationUser,
  type CollaborationUser,
} from "@/components/editor/collaboration/collaborationExtensions";
import { CollaborationPresence } from "@/components/editor/collaboration/CollaborationPresence";
import { takeUrlParam } from "@/demoUrlToken";

const SLASH_CATEGORIES = [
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

const ADDON_EXTENSIONS = [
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

const LOCAL_EXTENSIONS = [
  ...createEditorExtensions({ slashCategories: SLASH_CATEGORIES }),
  ...ADDON_EXTENSIONS,
];

// The Ask AI endpoint; without VITE_AI_URL the panel posts to /api/ai on this origin.
const AI_URL = import.meta.env.VITE_AI_URL as string | undefined;

const COLLAB_URL =
  import.meta.env.VITE_COLLAB_URL ?? "ws://localhost:8001/collaboration";

function App() {
  // Open /?room=<name> in two tabs to collaborate; without it, edit locally.
  const room = new URLSearchParams(window.location.search).get("room");

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <TooltipProvider>
        {room ? <CollaborativeEditorPage room={room} /> : <LocalEditorPage />}
      </TooltipProvider>
    </ThemeProvider>
  );
}

function LocalEditorPage() {
  const editor = useEditor({ extensions: LOCAL_EXTENSIONS, content: DEFAULT_EDITOR_CONTENT });
  return <EditorPage editor={editor} />;
}

// A collaboration token from ?token= (handy for trying read-only links) or VITE_COLLAB_TOKEN.
// Mint one with `pnpm collab:token --room <name>` in ../server. The ?token= is
// removed from the address bar on load and kept in memory only; production
// apps should fetch tokens from their own backend instead.
const COLLAB_TOKEN = takeUrlParam("token") ?? (import.meta.env.VITE_COLLAB_TOKEN as string | undefined);

function CollaborativeEditorPage({ room }: { room: string }) {
  const collaboration = useCollaboration({
    url: COLLAB_URL,
    room,
    token: COLLAB_TOKEN,
    onAuthenticationFailed: (reason) =>
      console.warn(`Collaboration: the server rejected the connection (${reason}).`),
  });
  const [user] = useState(createRandomCollaborationUser);

  if (!collaboration.session) return null;
  return (
    <CollaborativeEditor
      room={room}
      user={user}
      session={collaboration.session}
      collaboration={collaboration}
    />
  );
}

function CollaborativeEditor({
  room,
  user,
  session,
  collaboration,
}: {
  room: string;
  user: CollaborationUser;
  session: CollaborationSession;
  collaboration: UseCollaborationResult;
}) {
  const extensions = useMemo(
    () => [
      ...createEditorExtensions({ slashCategories: SLASH_CATEGORIES, history: false }),
      ...ADDON_EXTENSIONS,
      ...createCollaborationExtensions(session, user),
    ],
    [session, user],
  );
  // Read-only tokens can't edit; the server drops their changes anyway.
  const editable = !collaboration.readOnly && collaboration.connection !== "unauthorized";
  const editor = useEditor({ extensions, content: "", editable }, [extensions]);
  useSeedCollaborativeContent(editor, collaboration, DEFAULT_EDITOR_CONTENT);

  return (
    <EditorPage
      editor={editor}
      headerStart={
        <div className="flex items-center gap-3">
          <CollaborationPresence
            session={session}
            status={collaboration.status}
            connection={collaboration.connection}
            readOnly={collaboration.readOnly}
          />
          <span className="text-xs text-muted-foreground">Room: {room}</span>
        </div>
      }
    />
  );
}

function EditorPage({
  editor,
  headerStart,
}: {
  editor: EditorInstance | null;
  headerStart?: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-3xl">
        <Editor editor={editor}>
          <div className="mb-4 flex items-center justify-between gap-2">
            {headerStart ?? <span />}
            <div className="flex items-center gap-2">
              <Editor.Export />
              <ModeToggle />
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

export default App;
