import { useEffect, useRef, useState } from "react";
import type { Content, Editor } from "@tiptap/core";
import * as Y from "yjs";
import { HocuspocusProvider, WebSocketStatus } from "@hocuspocus/provider";
import { attachOfflineStore } from "./offlineStore";

export interface CollaborationSession {
  doc: Y.Doc;
  provider: HocuspocusProvider;
}

export type CollaborationToken = string | (() => string | Promise<string>);

export interface UseCollaborationOptions {
  /** Hocuspocus WebSocket URL, e.g. "ws://localhost:8001/collaboration". */
  url: string;
  /** Document name — everyone connected to the same room edits the same document. */
  room: string;
  /**
   * Sent to the server's `onAuthenticate` hook. Pass a function (your
   * `getToken`) to fetch a fresh token: it is called on every (re)connect, when
   * the server asks for a refresh before the current token expires, and once
   * or twice more when the server rejects a token as `token-expired`. It
   * doesn't need memoizing.
   */
  token?: CollaborationToken;
  /**
   * Called when the server rejects the token, with its reason (e.g.
   * "token-expired"). With a token function, an expired token is first retried
   * with fresh tokens; this fires only if that fails too.
   */
  onAuthenticationFailed?: (reason: string) => void;
  /**
   * `false` creates the Y.Doc with garbage collection off, before the provider
   * connects. Version history needs that, or deleted text is already gone and
   * an old snapshot cannot be restored. The document then keeps every edit in
   * memory. Defaults to on.
   */
  gc?: boolean;
  /**
   * Persists the room in IndexedDB (`y-indexeddb`, loaded on first use) so
   * edits made offline are still here after a reload and merge on reconnect.
   * Defaults to off.
   */
  offline?: boolean;
}

/**
 * - `connecting`: first connection attempt
 * - `connected`: connected and authenticated
 * - `reconnecting`: lost the connection and retrying; edits are kept locally
 * - `offline`: the browser has no network; edits sync when it comes back
 * - `unauthorized`: the server rejected the token
 */
export type CollaborationConnection =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "offline"
  | "unauthorized";

export interface UseCollaborationResult {
  /** `null` until the provider is created (first effect run). */
  session: CollaborationSession | null;
  status: WebSocketStatus;
  /** True once the initial document state has been received from the server. */
  synced: boolean;
  /** Connection state for UI, combining socket status, reconnects and auth. */
  connection: CollaborationConnection;
  /** True when the server granted read-only access. Make the editor non-editable. */
  readOnly: boolean;
  /** The server's rejection reason, or null. */
  authError: string | null;
}

export function collaborationConnection({
  status,
  everConnected,
  authError,
  online = true,
}: {
  status: WebSocketStatus;
  everConnected: boolean;
  authError: string | null;
  /** `navigator.onLine`. */
  online?: boolean;
}): CollaborationConnection {
  if (authError) return "unauthorized";
  if (status === WebSocketStatus.Connected) return "connected";
  if (!online) return "offline";
  // The provider retries forever, flipping between Disconnected and Connecting.
  return everConnected ? "reconnecting" : "connecting";
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

/** Fresh-token retries after a `token-expired` rejection, before giving up. */
const MAX_TOKEN_REFRESHES = 2;

/**
 * Owns the Y.Doc + HocuspocusProvider pair for one room. Created inside an
 * effect rather than during render so React StrictMode's mount → unmount →
 * mount cycle tears down and recreates the provider cleanly instead of
 * leaving the editor bound to an already-destroyed one.
 */
export function useCollaboration({
  url,
  room,
  token,
  onAuthenticationFailed,
  gc = true,
  offline = false,
}: UseCollaborationOptions): UseCollaborationResult {
  const [session, setSession] = useState<CollaborationSession | null>(null);
  const [status, setStatus] = useState<WebSocketStatus>(WebSocketStatus.Connecting);
  const [synced, setSynced] = useState(false);
  const [everConnected, setEverConnected] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const online = useOnline();

  // Latest callbacks without reconnecting when their identity changes.
  const tokenRef = useRef(token);
  const onFailedRef = useRef(onAuthenticationFailed);
  useEffect(() => {
    tokenRef.current = token;
    onFailedRef.current = onAuthenticationFailed;
  });
  // A string token is part of the connection; a function is read on each connect.
  const tokenKey = typeof token === "string" ? token : typeof token;

  useEffect(() => {
    const doc = new Y.Doc(gc ? undefined : { gc: false });
    let closed = false;
    let offlineStore: { destroy: () => Promise<void> } | null = null;
    if (offline) {
      void attachOfflineStore(doc, room)
        .then((store) => {
          if (closed) void store.destroy();
          else offlineStore = store;
        })
        .catch(() => {
          // The IndexedDB chunk failed to load. Editing continues without a local copy.
        });
    }
    let refreshes = 0;
    const provider: HocuspocusProvider = new HocuspocusProvider({
      url,
      name: room,
      document: doc,
      token: async () => {
        const current = tokenRef.current;
        return (typeof current === "function" ? await current() : current) ?? "";
      },
      onStatus: ({ status }) => {
        setStatus(status);
        if (status === WebSocketStatus.Connected) setEverConnected(true);
      },
      onSynced: ({ state }) => setSynced(state),
      onAuthenticated: ({ scope }) => {
        refreshes = 0;
        setReadOnly(scope === "readonly");
        setAuthError(null);
      },
      onAuthenticationFailed: ({ reason }) => {
        // The server closes an expired document with a `token-expired` auth
        // failure; re-authenticate on the same socket with a fresh token().
        if (reason === "token-expired" && typeof tokenRef.current === "function" && refreshes < MAX_TOKEN_REFRESHES) {
          refreshes += 1;
          void provider.sendToken();
          return;
        }
        setAuthError(reason || "permission-denied");
        onFailedRef.current?.(reason);
      },
    });

    setSession({ doc, provider });
    setStatus(WebSocketStatus.Connecting);
    setSynced(false);
    setEverConnected(false);
    setReadOnly(false);
    setAuthError(null);

    return () => {
      closed = true;
      void offlineStore?.destroy();
      provider.destroy();
      doc.destroy();
      setSession(null);
    };
  }, [url, room, tokenKey, gc, offline]);

  return {
    session,
    status,
    synced,
    connection: collaborationConnection({ status, everConnected, authError, online }),
    readOnly,
    authError,
  };
}

/** Y.Map holding blockcn's per-document flags. */
const META_MAP = "blockcn";

/**
 * Client-side seeding, for setups without a server `seed` hook. Prefer the
 * server: the example server's `seed` option (COLLAB_SEED=demo) fills a new
 * room once in `onLoadDocument`, which is race-free.
 *
 * Inserts `content` once the room has synced, if the shared document is empty
 * and was never seeded. The `seeded` flag is written to the `blockcn` Y.Map in
 * the same Yjs transaction as the content, so a later visitor never re-seeds a
 * room whose content was deleted. Read-only or non-editable clients never
 * seed. Two clients that open a brand-new room at the same instant can still
 * both seed it before either sees the other's flag; only the server avoids
 * that. Don't pass `content` to `useEditor` itself in collaborative mode.
 */
export function useSeedCollaborativeContent(
  editor: Editor | null,
  {
    session,
    synced,
    readOnly,
  }: Pick<UseCollaborationResult, "session" | "synced"> & Partial<Pick<UseCollaborationResult, "readOnly">>,
  content: Content,
) {
  useEffect(() => {
    if (!editor || !session || !synced || readOnly || !editor.isEditable) return;
    const meta = session.doc.getMap(META_MAP);
    // "default" is the Collaboration extension's default `field`.
    if (meta.get("seeded") || session.doc.getXmlFragment("default").length > 0) return;
    // y-tiptap writes the editor change inside this transaction, so the flag
    // and the content reach other clients as one update.
    session.doc.transact(() => {
      meta.set("seeded", true);
      editor.commands.setContent(content);
    });
  }, [editor, session, synced, readOnly, content]);
}
