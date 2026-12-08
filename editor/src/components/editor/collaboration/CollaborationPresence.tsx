"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { WebSocketStatus } from "@hocuspocus/provider";
import { Eye } from "../icons";
import {
  collaborationConnection,
  type CollaborationConnection,
  type CollaborationSession,
} from "./useCollaboration";
import { useMessages } from "../../../components/editor/messagesContext";
import { format } from "../../../editor-core/i18n/messages";
import { cn } from "@/lib/utils";
import {
  blockNameAtCursor,
  isPresenceIdle,
  nextFollow,
  readPresentUsers,
  scrollCaretIntoView,
  shouldStopFollow,
  type PresentUser,
} from "./presenceUsers";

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
  /** Scrolls to a remote caret and keeps following it. */
  editor?: Editor | null;
  /** Avatars fade after this long without a caret move. Defaults to five minutes. */
  idleAfterMs?: number;
  /** Clock for idle checks. Tests pass a fixed time. */
  now?: number;
  /** Shows "{name} is editing {block}" for the remote user who last moved. */
  showEditing?: boolean;
}

// Connection labels come from `messages.collaboration.status` (full, for the
// title) and `.short` (next to the dot; `connected` shows only the dot).

const CONNECTION_DOT: Record<CollaborationConnection, string> = {
  connected: "bg-emerald-500",
  connecting: "bg-amber-500",
  reconnecting: "bg-amber-500 animate-pulse",
  offline: "bg-muted-foreground",
  unauthorized: "bg-destructive",
};

const DEFAULT_IDLE_MS = 5 * 60 * 1000;

/** Avatars of everyone in the room plus a connection-status dot. */
export function CollaborationPresence({
  session,
  status,
  connection: connectionProp,
  readOnly = false,
  className,
  max = 4,
  editor = null,
  idleAfterMs = DEFAULT_IDLE_MS,
  now,
  showEditing = true,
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
  const messages = useMessages().collaboration;
  const label = messages.status[connection];
  const text = messages.short[connection];
  const [users, setUsers] = useState<PresentUser[]>([]);
  const [following, setFollowing] = useState<number | null>(null);
  const seen = useRef(new Map<number, number>());
  const cursorKey = useRef(new Map<number, string>());
  const [clock, setClock] = useState(now ?? 0);

  useEffect(() => {
    const awareness = session.provider.awareness;
    if (!awareness) return;
    const update = () => {
      const time = now ?? Date.now();
      setClock(time);
      const next = readPresentUsers(awareness.getStates(), awareness.clientID);
      for (const user of next) {
        const key = JSON.stringify(user.cursor ?? null);
        if (cursorKey.current.get(user.clientId) !== key) {
          cursorKey.current.set(user.clientId, key);
          seen.current.set(user.clientId, time);
        }
      }
      setUsers(next);
    };
    update();
    awareness.on("change", update);
    return () => awareness.off("change", update);
  }, [session, now]);

  useEffect(() => {
    if (now != null) return;
    const delay = Math.min(Math.max(idleAfterMs, 1_000), 30_000);
    const timer = window.setInterval(() => setClock(Date.now()), delay);
    return () => window.clearInterval(timer);
  }, [now, idleAfterMs]);

  useEffect(() => {
    if (following == null) return;
    const user = users.find((entry) => entry.clientId === following && !entry.isSelf);
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- stop following a user who left
      setFollowing(null);
      return;
    }
    if (editor) scrollCaretIntoView(editor.view.dom, user);
    const stop = (event: KeyboardEvent) => {
      const inEditor = editor ? editor.view.dom.contains(event.target as Node) : false;
      if (event.key === "Escape" || (inEditor && shouldStopFollow(event.key))) setFollowing(null);
    };
    document.addEventListener("keydown", stop);
    return () => document.removeEventListener("keydown", stop);
  }, [following, users, editor]);

  const visible = users.slice(0, max);
  const hidden = users.length - visible.length;
  /* eslint-disable react-hooks/refs -- last-activity times; presence updates and the idle clock re-render this */
  const editing = showEditing
    ? users
        .filter((user) => !user.isSelf && user.cursor && !isPresenceIdle(seen.current.get(user.clientId) ?? clock, clock, idleAfterMs))
        .sort((a, b) => (seen.current.get(b.clientId) ?? 0) - (seen.current.get(a.clientId) ?? 0))[0]
    : undefined;
  /* eslint-enable react-hooks/refs */
  const editingBlock = editing ? blockNameAtCursor(session.doc, editing.cursor) : null;
  const editingText =
    editing && editingBlock
      ? format(messages.editing, {
          name: editing.name,
          block: messages.blocks[editingBlock] ?? editingBlock,
        })
      : null;

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span
        role="status"
        className="flex items-center gap-1.5 text-xs text-muted-foreground"
        title={label}
      >
        <span className={cn("size-2 rounded-full", CONNECTION_DOT[connection])} aria-hidden />
        {text ? <span>{text}</span> : <span className="sr-only">{label}</span>}
      </span>
      {readOnly && (
        <span
          className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground"
          title={messages.readOnlyTitle}
        >
          <Eye className="size-3" aria-hidden />
          {messages.readOnly}
        </span>
      )}
      {editingText ? <span className="text-xs text-muted-foreground">{editingText}</span> : null}
      <div className="flex -space-x-2">
        {/* eslint-disable-next-line react-hooks/refs -- last-activity times; presence updates and the idle clock re-render this */}
        {visible.map((user) => {
          const idle = !user.isSelf && isPresenceIdle(seen.current.get(user.clientId) ?? clock, clock, idleAfterMs);
          const name = user.isSelf ? `${user.name} (${messages.you})` : user.name;
          return (
            <button
              key={user.clientId}
              type="button"
              title={name}
              aria-label={user.isSelf ? name : format(messages.follow, { name: user.name })}
              aria-pressed={following === user.clientId}
              disabled={user.isSelf}
              data-idle={idle ? "true" : undefined}
              className={cn(
                "flex size-7 items-center justify-center rounded-full border-2 border-background text-xs font-semibold text-white focus-visible:ring-2 focus-visible:ring-ring",
                idle && "opacity-40",
              )}
              style={{ backgroundColor: user.color }}
              onClick={() => {
                const next = nextFollow(following, user.clientId);
                setFollowing(next);
                if (next != null && editor) scrollCaretIntoView(editor.view.dom, user);
              }}
            >
              {user.name.charAt(0).toUpperCase()}
            </button>
          );
        })}
        {hidden > 0 && (
          <span
            className="flex size-7 items-center justify-center rounded-full border-2 border-background bg-muted text-xs font-medium text-muted-foreground"
            title={format(messages.more, { count: hidden })}
          >
            +{hidden}
          </span>
        )}
      </div>
    </div>
  );
}
