import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEditor } from "@/components/editor/useEditor";
import { useAutosave } from "@/components/editor/useAutosave";
import { EditorPage } from "@/demo/EditorPage";
import { buildDemoKit } from "@/demo/kit";
import { readDemoParams } from "@/demo/params";
import { sampleLocale } from "@/demo/sampleLocale";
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
  const params = useMemo(() => readDemoParams(window.location.search), []);
  const kit = useMemo(() => buildDemoKit(params.addons), [params.addons]);
  const [initial] = useState(() => loadDemo("local") ?? DEMO_EDITOR_CONTENT);
  const editor = useEditor(
    { extensions: kit.extensions, content: initial, editable: !params.readOnly },
    [kit.extensions, params.readOnly],
  );
  useAutosave(editor, (json) => saveDemo("local", json));
  useEffect(() => startBelowCover(editor), [editor]);
  return (
    <EditorPage
      editor={editor}
      dir={params.dir}
      messages={params.lang === "de" ? sampleLocale : undefined}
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
