import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { IncomingMessage, Server as HttpServer } from "node:http";
import { WebSocketServer, type RawData } from "ws";
import { Hocuspocus } from "@hocuspocus/server";
import * as Y from "yjs";

export const COLLABORATION_PATH = "/collaboration";

const DATA_DIR = path.resolve(process.env.COLLAB_DATA_DIR || "data");

// encodeURIComponent leaves no path separators, so a room name can't escape DATA_DIR.
function documentFile(documentName: string): string {
  return path.join(DATA_DIR, `${encodeURIComponent(documentName)}.bin`);
}

/**
 * Yjs sync + awareness for the editor's collaboration addon. Documents are
 * persisted as Yjs update files under DATA_DIR so rooms survive restarts.
 * There is no authentication: anyone who can reach this server can open and
 * edit any room — add an `onAuthenticate` hook before exposing it publicly.
 */
const hocuspocus = new Hocuspocus({
  quiet: true,
  async onLoadDocument({ documentName, document }) {
    try {
      const update = await readFile(documentFile(documentName));
      Y.applyUpdate(document, new Uint8Array(update));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    return document;
  },
  async onStoreDocument({ documentName, document }) {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(documentFile(documentName), Y.encodeStateAsUpdate(document));
  },
});

// Hocuspocus v4 takes a Fetch-API Request rather than Node's IncomingMessage.
function toWebRequest(request: IncomingMessage): Request {
  const headers = new Headers();
  for (const [key, value] of Object.entries(request.headers)) {
    if (value === undefined) continue;
    headers.set(key, Array.isArray(value) ? value.join(", ") : value);
  }
  const host = request.headers.host ?? "localhost";
  return new Request(`http://${host}${request.url ?? "/"}`, { headers });
}

function toUint8Array(data: RawData): Uint8Array {
  if (Array.isArray(data)) return new Uint8Array(Buffer.concat(data));
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}

/** Serves Hocuspocus on `ws://<host>/collaboration`, sharing the given HTTP server's port. */
export function attachCollaboration(server: HttpServer): void {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    if (pathname !== COLLABORATION_PATH) {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (websocket) => {
      const connection = hocuspocus.handleConnection(websocket, toWebRequest(request));
      websocket.on("message", (data) => connection.handleMessage(toUint8Array(data)));
      websocket.on("close", (code, reason) =>
        connection.handleClose({ code, reason: reason.toString() }),
      );
      websocket.on("error", (error) => console.error("Collaboration socket error:", error));
    });
  });
}

/** Writes any debounced, not-yet-stored document changes to disk before exit. */
export function flushCollaboration(): void {
  hocuspocus.flushPendingStores();
}
