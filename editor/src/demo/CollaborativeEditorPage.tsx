import { useMemo, useState } from "react";
import { useEditor } from "@/components/editor/useEditor";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { ADDON_EXTENSIONS, EditorPage, SLASH_CATEGORIES } from "@/demo/EditorPage";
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
import type { TextDirection } from "@/editor-core/direction";

/**
 * The demo's collaborative page. App.tsx loads it lazily, so Yjs and the
 * Hocuspocus provider only download when a ?room= is open.
 */
export default function CollaborativeEditorPage({
  room,
  url,
  token,
  dir,
}: {
  room: string;
  url: string;
  token?: string;
  dir?: TextDirection;
}) {
  const collaboration = useCollaboration({
    url,
    room,
    token,
    onAuthenticationFailed: (reason) =>
      console.warn(`Collaboration: the server rejected the connection (${reason}).`),
  });
  const [user] = useState(createRandomCollaborationUser);

  if (!collaboration.session) return null;
  return (
    <CollaborativeEditor
      room={room}
      dir={dir}
      user={user}
      session={collaboration.session}
      collaboration={collaboration}
    />
  );
}

function CollaborativeEditor({
  room,
  dir,
  user,
  session,
  collaboration,
}: {
  room: string;
  dir?: TextDirection;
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
      dir={dir}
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
