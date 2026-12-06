import { lazy, Suspense, useEffect, useMemo } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEditor } from "@/components/editor/useEditor";
import { useAutosave } from "@/components/editor/useAutosave";
import { EditorPage } from "@/demo/EditorPage";
import { useDemoParams } from "@/demo/demoNavigation";
import { buildDemoKit } from "@/demo/kit";
import { DEMO_ADDON_IDS } from "@/demo/params";
import { localeFor } from "@/demo/sampleLocale";
import { DEMO_EDITOR_CONTENT, startBelowCover } from "@/demo/starterContent";
import { loadDemo, saveDemo } from "@/demo/storage";
import { takeUrlParam } from "@/demoUrlToken";
import { demoServerEndpoints } from "@/demo/server";

// Collaboration (Yjs, Hocuspocus) is only downloaded for ?room= pages.
const CollaborativeEditorPage = lazy(() => import("@/demo/CollaborativeEditorPage"));

const COLLAB_URL = demoServerEndpoints().collab;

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
            <CollaborativeEditorPage room={room} url={COLLAB_URL} token={COLLAB_TOKEN} />
          </Suspense>
        ) : (
          <LocalEditorPage />
        )}
      </TooltipProvider>
    </ThemeProvider>
  );
}

function LocalEditorPage() {
  const params = useDemoParams();
  const kit = useMemo(() => buildDemoKit(params.addons), [params.addons]);
  // Saved in the toggle handler before the URL changes, so a rebuilt editor keeps what was just typed.
  const snapshot = `${params.readOnly}:${DEMO_ADDON_IDS.filter((id) => params.addons.has(id)).join(",")}`;
  const content = useMemo(() => {
    // snapshot is the cache key: the saved document is re-read when add-ons or read-only change.
    void snapshot;
    return loadDemo("local") ?? DEMO_EDITOR_CONTENT;
  }, [snapshot]);
  const editor = useEditor(
    { extensions: kit.extensions, content, editable: !params.readOnly },
    [kit.extensions, params.readOnly],
  );
  useAutosave(editor, (json) => saveDemo("local", json));
  useEffect(() => startBelowCover(editor), [editor]);
  return (
    <EditorPage
      editor={editor}
      dir={params.dir}
      messages={localeFor(params.lang)}
      chrome={kit.chrome}
      comments={params.addons.has("comments")}
    />
  );
}

// A collaboration token from ?token= (handy for trying read-only links) or VITE_COLLAB_TOKEN.
// Mint one with `pnpm collab:token --room <name>` in ../server. The ?token= is
// removed from the address bar on load and kept in memory only; production
// apps should fetch tokens from their own backend instead.
const COLLAB_TOKEN = takeUrlParam("token") ?? (import.meta.env.VITE_COLLAB_TOKEN as string | undefined);

export default App;
