import { useEffect, useState } from "react";
import { WebSocketStatus } from "@hocuspocus/provider";
import { Eye } from "lucide-react";
import {
  collaborationConnection,
  type CollaborationConnection,
  type CollaborationSession,
} from "@/components/editor/collaboration/useCollaboration";
import type { CollaborationUser } from "@/components/editor/collaboration/collaborationExtensions";
import { cn } from "@/lib/utils";

interface PresentUser extends CollaborationUser {
  clientId: number;
  isSelf: boolean;
}

interface CollaborationPresenceProps {
  session: CollaborationSession;
  status: WebSocketStatus;
  /** From `useCollaboration`. Adds reconnecting and unauthorized states to the status. */
  connection?: CollaborationConnection;
  /** Shows a "Read-only" badge. */
  readOnly?: boolean;
  className?: string;
  /** Avatars shown before collapsing the rest into a "+N" chip. */
  max?: number;
}

const CONNECTION_LABEL: Record<CollaborationConnection, string> = {
  connected: "Connected",
  connecting: "Connecting…",
  reconnecting: "Reconnecting…",
  offline: "Offline — changes will sync when reconnected",
  unauthorized: "Not authorized for this room",
};

/** Short text shown next to the dot; `connected` shows only the dot. */
const CONNECTION_TEXT: Partial<Record<CollaborationConnection, string>> = {
  connecting: "Connecting…",
  reconnecting: "Reconnecting…",
  offline: "Offline",
  unauthorized: "No access",
};

const CONNECTION_DOT: Record<CollaborationConnection, string> = {
  connected: "bg-emerald-500",
  connecting: "bg-amber-500",
  reconnecting: "bg-amber-500 animate-pulse",
  offline: "bg-muted-foreground",
  unauthorized: "bg-destructive",
};

function readUsers(session: CollaborationSession): PresentUser[] {
  const awareness = session.provider.awareness;
  if (!awareness) return [];
  const users: PresentUser[] = [];
  awareness.getStates().forEach((state, clientId) => {
    const user = state.user as CollaborationUser | undefined;
    if (!user?.name) return;
    users.push({ ...user, clientId, isSelf: clientId === awareness.clientID });
  });
  return users.sort((a, b) => Number(b.isSelf) - Number(a.isSelf));
}

/** Avatars of everyone in the room plus a connection-status dot. */
export function CollaborationPresence({
  session,
  status,
  connection: connectionProp,
  readOnly = false,
  className,
  max = 4,
}: CollaborationPresenceProps) {
  // Without `connection`, fall back to the socket status alone.
  const connection =
    connectionProp ??
    collaborationConnection({
      status,
      everConnected: false,
      authError: null,
      online: status !== WebSocketStatus.Disconnected,
    });
  const text = CONNECTION_TEXT[connection];
  const [users, setUsers] = useState<PresentUser[]>(() => readUsers(session));

  useEffect(() => {
    const awareness = session.provider.awareness;
    if (!awareness) return;
    const update = () => setUsers(readUsers(session));
    update();
    awareness.on("change", update);
    return () => awareness.off("change", update);
  }, [session]);

  const visible = users.slice(0, max);
  const hidden = users.length - visible.length;

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span
        role="status"
        className="flex items-center gap-1.5 text-xs text-muted-foreground"
        title={CONNECTION_LABEL[connection]}
      >
        <span className={cn("size-2 rounded-full", CONNECTION_DOT[connection])} aria-hidden />
        {text ? <span>{text}</span> : <span className="sr-only">{CONNECTION_LABEL[connection]}</span>}
      </span>
      {readOnly && (
        <span
          className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground"
          title="You can view this document but not edit it"
        >
          <Eye className="size-3" aria-hidden />
          Read-only
        </span>
      )}
      <div className="flex -space-x-2">
        {visible.map((user) => (
          <span
            key={user.clientId}
            title={user.isSelf ? `${user.name} (you)` : user.name}
            className="flex size-7 items-center justify-center rounded-full border-2 border-background text-xs font-semibold text-white"
            style={{ backgroundColor: user.color }}
          >
            {user.name.charAt(0).toUpperCase()}
          </span>
        ))}
        {hidden > 0 && (
          <span className="flex size-7 items-center justify-center rounded-full border-2 border-background bg-muted text-xs font-medium text-muted-foreground">
            +{hidden}
          </span>
        )}
      </div>
    </div>
  );
}
