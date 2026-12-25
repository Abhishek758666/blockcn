import { useEffect, useMemo, useRef, useState } from "react";
import { useEditor } from "@/components/editor/useEditor";
import { useDemoParams } from "@/demo/demoNavigation";
import { buildDemoKit } from "@/demo/kit";
import { addonsFromKey, demoAddonKey, readDemoParams } from "@/demo/params";
import { localeFor } from "@/demo/sampleLocale";
import { loadDemo } from "@/demo/storage";
import { EditorPage } from "@/demo/EditorPage";
import {
  useCollaboration,
  type CollaborationSession,
  type UseCollaborationResult,
} from "@/components/editor/collaboration/useCollaboration";
import { useSyncStatus } from "@/components/editor/collaboration/syncStatus";
import { SyncStatus } from "@/components/editor/collaboration/SyncStatus";
import {
  createCollaborationExtensions,
  createRandomCollaborationUser,
  type CollaborationUser,
} from "@/components/editor/collaboration/collaborationExtensions";
import { CollaborationPresence } from "@/components/editor/collaboration/CollaborationPresence";
import type { TextDirection } from "@/editor-core/direction";
import type { DemoParams } from "@/demo/params";

/**
 * The demo's collaborative page. App.tsx loads it lazily, so Yjs and the
 * Hocuspocus provider only download when a ?room= is open.
 */
export default function CollaborativeEditorPage({
  room,
  url,
  token,
}: {
  room: string;
  url: string;
  token?: string;
}) {
  const params = useDemoParams();
  // Garbage collection is fixed when the doc is created. Toggling Versions must
  // not open a second connection just to flip it.
  const [gc] = useState(() => !readDemoParams(window.location.search).addons.has("versions"));
  const collaboration = useCollaboration({
    url,
    room,
    token,
    gc,
    onAuthenticationFailed: (reason) =>
      console.warn(`Collaboration: the server rejected the connection (${reason}).`),
  });
  const [user] = useState(createRandomCollaborationUser);

  if (!collaboration.session) return null;
  return (
    <CollaborativeEditor
      // Add-ons rebuild the editor: a new key remounts it with its UI, on the same connection.
      key={demoAddonKey(params.addons)}
      room={room}
      dir={params.dir}
      lang={params.lang}
      readOnly={params.readOnly}
      seed={params.seed}
      addons={params.addons}
      token={token}
      user={user}
      session={collaboration.session}
      collaboration={collaboration}
    />
  );
}

function CollaborativeEditor({
  room,
  dir,
  lang,
  readOnly,
  seed,
  addons,
  token,
  user,
  session,
  collaboration,
}: {
  room: string;
  dir?: TextDirection;
  lang?: DemoParams["lang"];
  readOnly: boolean;
  seed: boolean;
  addons: ReturnType<typeof readDemoParams>["addons"];
  token?: string;
  user: CollaborationUser;
  session: CollaborationSession;
  collaboration: UseCollaborationResult;
}) {
  const addonKey = demoAddonKey(addons);
  const kit = useMemo(() => buildDemoKit(addonsFromKey(addonKey), { history: false, room, token }), [addonKey, room, token]);
  const extensions = useMemo(
    () => [...kit.extensions, ...createCollaborationExtensions(session, user)],
    [kit, session, user],
  );
  // Read-only tokens can't edit; the server drops their changes anyway.
  const editable = !readOnly && !collaboration.readOnly && collaboration.connection !== "unauthorized";
  // New rooms get their starter content from the server (COLLAB_SEED=demo), once.
  // seed=1 replaces that with the snapshot saved when Collaborate was pressed.
  const editor = useEditor({ extensions, content: "", editable }, [extensions]);
  const applied = useRef(false);
  useEffect(() => {
    if (applied.current || !seed || !editor || !collaboration.synced) return;
    applied.current = true;
    const json = loadDemo(room);
    if (json && editor.isEditable) editor.commands.setContent(json);
    const url = new URL(window.location.href);
    url.searchParams.delete("seed");
    window.history.replaceState(null, "", url);
  }, [seed, editor, collaboration.synced, room]);

  // Built once per connection change, not per render, so the memoized page above can skip work.
  const header = useMemo(
    () => (
      <div className="flex items-center gap-3">
        <CollaborationPresence
          session={session}
          status={collaboration.status}
          connection={collaboration.connection}
          readOnly={collaboration.readOnly}
          editor={editor}
        />
        <LiveSyncStatus collaboration={collaboration} />
        <span className="text-xs text-muted-foreground">Room: {room}</span>
      </div>
    ),
    [session, collaboration, editor, room],
  );

  return (
    <EditorPage
      editor={editor}
      dir={dir}
      messages={localeFor(lang)}
      chrome={kit.chrome}
      comments={addons.has("comments")}
      storageId={room}
      headerStart={header}
    />
  );
}

/**
 * The sync badge on its own: the pending count changes with every edit, and only
 * this badge should repaint for it, not the whole page.
 */
function LiveSyncStatus({ collaboration }: { collaboration: UseCollaborationResult }) {
  const sync = useSyncStatus(collaboration);
  return <SyncStatus status={sync.status} pendingChanges={sync.pendingChanges} />;
}
