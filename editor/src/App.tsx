import { useMemo, useState } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DEFAULT_EDITOR_CONTENT, useEditor } from "@/components/editor/useEditor";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { ADDON_EXTENSIONS, EditorPage, LOCAL_EXTENSIONS, SLASH_CATEGORIES } from "@/demo/EditorPage";
import {
  useCollaboration,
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

// Open /?dir=rtl to check right-to-left layout.
const DIR = new URLSearchParams(window.location.search).get("dir") === "rtl" ? "rtl" : undefined;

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
  return <EditorPage editor={editor} dir={DIR} />;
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
  // New rooms get their starter content from the server (COLLAB_SEED=demo), once.
  const editor = useEditor({ extensions, content: "", editable }, [extensions]);

  return (
    <EditorPage
      editor={editor}
      dir={DIR}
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

export default App;
