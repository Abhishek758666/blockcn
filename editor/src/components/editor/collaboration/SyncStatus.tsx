"use client";

import { useMessages } from "../../../components/editor/messagesContext";
import { format } from "../../../editor-core/i18n/messages";
import type { SyncStatusName } from "./syncStatus";

/** Connection label: connecting, connected, offline, saving, or saved. */
export function SyncStatus({ status, pendingChanges }: { status: SyncStatusName; pendingChanges: number }) {
  const messages = useMessages().collaboration.sync;
  const text = status === "saving" ? format(messages.saving, { count: pendingChanges }) : messages[status];
  return (
    <span role="status" className="text-xs text-muted-foreground">
      {text}
    </span>
  );
}
