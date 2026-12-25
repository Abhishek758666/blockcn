import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEditor } from "@/components/editor/useEditor";
import { useAutosave } from "@/components/editor/useAutosave";
import { EditorPage } from "@/demo/EditorPage";
import { useDemoParams } from "@/demo/demoNavigation";
import { buildDemoKit } from "@/demo/kit";
import { addonsFromKey, demoAddonKey, readForcedTheme, type DemoParams } from "@/demo/params";
import { localeFor } from "@/demo/sampleLocale";
import { DEMO_EDITOR_CONTENT, PREVIEW_CONTENT, startBelowCover } from "@/demo/starterContent";
import { loadDemo, saveDemo } from "@/demo/storage";
import { takeUrlParam } from "@/demoUrlToken";
import { demoServerEndpoints } from "@/demo/server";

// Collaboration (Yjs, Hocuspocus) is only downloaded for ?room= pages.
const CollaborativeEditorPage = lazy(() => import("@/demo/CollaborativeEditorPage"));

const COLLAB_URL = demoServerEndpoints().collab;

function App() {
  // Open /?room=<name> in two tabs to collaborate; without it, edit locally.
  const room = new URLSearchParams(window.location.search).get("room");
  const forcedTheme = readForcedTheme(window.location.search);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      forcedTheme={forcedTheme}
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
  // Add-ons and read-only rebuild the editor. A new key mounts a fresh editor and
  // UI together, as the old page reload did; swapping the editor under mounted
  // toolbars ran their selectors against the destroyed one.
  const key = `${params.readOnly}:${demoAddonKey(params.addons)}`;
  return <LocalEditor key={key} params={params} />;
}

function LocalEditor({ params }: { params: DemoParams }) {
  // `params.addons` is a new Set whenever the URL changes, including `?dir=`.
  // Rebuilding the kit would destroy the editor under the mounted toolbar.
  const addonKey = demoAddonKey(params.addons);
  const kit = useMemo(() => buildDemoKit(addonsFromKey(addonKey)), [addonKey]);
  // Saved in the toggle handler before the URL changes, so a rebuilt editor keeps what was just typed.
  const storageId = params.embedded ? "docs-preview" : "local";
  const [content] = useState(() => loadDemo(storageId) ?? (params.embedded ? PREVIEW_CONTENT : DEMO_EDITOR_CONTENT));
  const editor = useEditor(
    { extensions: kit.extensions, content, editable: !params.readOnly },
    [kit.extensions, params.readOnly],
  );
  useAutosave(editor, (json) => saveDemo(storageId, json));
  useEffect(() => startBelowCover(editor), [editor]);
  return (
    <EditorPage
      editor={editor}
      dir={params.dir}
      messages={localeFor(params.lang)}
      embedded={params.embedded}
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
