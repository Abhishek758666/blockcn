import { useEffect, useState } from "react";
import { WebSocketStatus } from "@hocuspocus/provider";
import type { CollaborationSession } from "@/components/editor/collaboration/useCollaboration";
import type { CollaborationUser } from "@/components/editor/collaboration/collaborationExtensions";
import { cn } from "@/lib/utils";

interface PresentUser extends CollaborationUser {
  clientId: number;
  isSelf: boolean;
}

interface CollaborationPresenceProps {
  session: CollaborationSession;
  status: WebSocketStatus;
  className?: string;
  /** Avatars shown before collapsing the rest into a "+N" chip. */
  max?: number;
}

const STATUS_LABEL: Record<WebSocketStatus, string> = {
  [WebSocketStatus.Connected]: "Connected",
  [WebSocketStatus.Connecting]: "Connecting…",
  [WebSocketStatus.Disconnected]: "Offline — changes will sync when reconnected",
};

const STATUS_DOT: Record<WebSocketStatus, string> = {
  [WebSocketStatus.Connected]: "bg-emerald-500",
  [WebSocketStatus.Connecting]: "bg-amber-500",
  [WebSocketStatus.Disconnected]: "bg-muted-foreground",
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
  className,
  max = 4,
}: CollaborationPresenceProps) {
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
        className={cn("size-2 rounded-full", STATUS_DOT[status])}
        title={STATUS_LABEL[status]}
        aria-label={STATUS_LABEL[status]}
      />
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
