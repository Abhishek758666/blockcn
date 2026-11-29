import { useEffect, useState } from "react";
import type { CollaborationConnection, CollaborationSession } from "./useCollaboration";

export type SyncStatusName = "connecting" | "connected" | "offline" | "saving" | "saved";

export function deriveSyncStatus({
  connection,
  synced,
  pendingChanges,
}: {
  connection: CollaborationConnection;
  synced: boolean;
  pendingChanges: number;
}): SyncStatusName {
  if (connection === "offline" || connection === "unauthorized") return "offline";
  if (connection === "connecting" || connection === "reconnecting") return "connecting";
  if (pendingChanges > 0) return "saving";
  if (synced) return "saved";
  return "connected";
}

/** Socket, sync, and unsynced-update count for one collaboration session. */
export function useSyncStatus(input: {
  session: CollaborationSession | null;
  connection: CollaborationConnection;
  synced: boolean;
}): { status: SyncStatusName; pendingChanges: number } {
  const [pendingChanges, setPendingChanges] = useState(0);
  useEffect(() => {
    const provider = input.session?.provider;
    if (!provider) return;
    const update = (event?: { number?: number }) => setPendingChanges(event?.number ?? provider.unsyncedChanges);
    update();
    provider.on("unsyncedChanges", update);
    return () => {
      provider.off("unsyncedChanges", update);
    };
  }, [input.session]);
  return {
    pendingChanges,
    status: deriveSyncStatus({ connection: input.connection, synced: input.synced, pendingChanges }),
  };
}
