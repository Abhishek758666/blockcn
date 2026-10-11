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

const SLASH_CATEGORIES = [
  MEDIA_SLASH_CATEGORY,
  TABLE_SLASH_CATEGORY,
  EXCALIDRAW_SLASH_CATEGORY,
  AI_SLASH_CATEGORY,
];

// Set VITE_UPLOAD_URL=http://localhost:8001/api/upload (server with
// ENABLE_UPLOADS=true) to store files; otherwise they stay as object URLs.
const UPLOAD_URL = import.meta.env.VITE_UPLOAD_URL as string | undefined;

const ADDON_EXTENSIONS = [
  ...createMediaExtensions({
    uploadFile: UPLOAD_URL ? createUploadFile({ endpoint: UPLOAD_URL }) : undefined,
  }),
  ...tableExtensions,
  ...excalidrawExtensions,
  AskAIExtension,
];

const LOCAL_EXTENSIONS = [
  ...createEditorExtensions({ slashCategories: SLASH_CATEGORIES }),
  ...ADDON_EXTENSIONS,
];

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

function CollaborativeEditorPage({ room }: { room: string }) {
  const collaboration = useCollaboration({ url: COLLAB_URL, room });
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
  const editor = useEditor({ extensions, content: "" }, [extensions]);
  useSeedCollaborativeContent(editor, collaboration, DEFAULT_EDITOR_CONTENT);

  return (
    <EditorPage
      editor={editor}
      headerStart={
        <div className="flex items-center gap-3">
          <CollaborationPresence session={session} status={collaboration.status} />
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
              <AskAI endpoint="http://localhost:8001/api/ai" />
            </Editor.Chrome>
          </Editor.Frame>
          <Editor.Outline />
        </Editor>
      </div>
    </div>
  );
}

export default App;
