import { lazy, Suspense } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DEFAULT_EDITOR_CONTENT, useEditor } from "@/components/editor/useEditor";
import { EditorPage, LOCAL_EXTENSIONS } from "@/demo/EditorPage";
import { takeUrlParam } from "@/demoUrlToken";

// Collaboration (Yjs, Hocuspocus) is only downloaded for ?room= pages.
const CollaborativeEditorPage = lazy(() => import("@/demo/CollaborativeEditorPage"));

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
        {room ? (
          <Suspense fallback={null}>
            <CollaborativeEditorPage room={room} url={COLLAB_URL} token={COLLAB_TOKEN} dir={DIR} />
          </Suspense>
        ) : (
          <LocalEditorPage />
        )}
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

export default App;
