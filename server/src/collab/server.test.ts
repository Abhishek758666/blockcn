import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import { COLLABORATION_PATH, createCollaboration, type Collaboration } from "../collaboration.js";
import { signCollabToken } from "./auth.js";
import type { Storage } from "./storage.js";

const SECRET = "test-secret-that-is-at-least-32-chars!!";

/** In-memory storage whose writes take a while, to prove shutdown waits for them. */
class SlowMemoryStorage implements Storage {
  data = new Map<string, Uint8Array>();
  stores = 0;
  async load(name: string) {
    return this.data.get(name) ?? null;
  }
  async store(name: string, update: Uint8Array) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    this.data.set(name, update);
    this.stores += 1;
  }
}

function textOf(update: Uint8Array | null | undefined): string {
  const doc = new Y.Doc();
  if (update) Y.applyUpdate(doc, update);
  return doc.getText("t").toString();
}

interface Client {
  provider: HocuspocusProvider;
  doc: Y.Doc;
  result: Promise<{ scope?: string; failed?: string }>;
}

function until(check: () => boolean, ms = 3000): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      if (check()) return resolve();
      if (Date.now() - start > ms) return reject(new Error("timed out"));
      setTimeout(tick, 10);
    };
    tick();
  });
}

describe("collaboration server", () => {
  let server: Server;
  let collaboration: Collaboration;
  let storage: SlowMemoryStorage;
  let url: string;
  const clients: Client[] = [];

  const connect = (room: string, token?: string): Client => {
    const doc = new Y.Doc();
    let settle!: (value: { scope?: string; failed?: string }) => void;
    const result = new Promise<{ scope?: string; failed?: string }>((resolve) => (settle = resolve));
    const provider = new HocuspocusProvider({
      url,
      name: room,
      document: doc,
      token: token ?? null,
      onAuthenticated: ({ scope }) => settle({ scope }),
      onAuthenticationFailed: ({ reason }) => settle({ failed: reason }),
    });
    const client = { provider, doc, result };
    clients.push(client);
    return client;
  };
  const token = (room: string, permission: "read" | "write") =>
    signCollabToken({ room, permission }, SECRET);

  before(async () => {
    storage = new SlowMemoryStorage();
    collaboration = createCollaboration({ storage, auth: { secret: SECRET, allowAnonymous: false } });
    server = createServer();
    collaboration.attach(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    url = `ws://localhost:${(server.address() as AddressInfo).port}${COLLABORATION_PATH}`;
  });

  after(async () => {
    for (const client of clients) client.provider.destroy();
    server.close();
  });

  it("rejects connections without a valid token, for a bad room name, or for another room", async () => {
    assert.deepEqual(await connect("demo").result, { failed: "missing-token" });
    assert.deepEqual(await connect("demo", "garbage").result, { failed: "invalid-token" });
    assert.deepEqual(await connect("demo", await token("other", "write")).result, { failed: "room-mismatch" });
    assert.deepEqual(await connect("../etc", await token("../etc", "write")).result, { failed: "invalid-room" });
    assert.equal(storage.data.size, 0, "rejected connections never touch storage");
  });

  it("syncs writers, gives readers a read-only connection and drops their edits", async () => {
    const writer = connect("doc-1", await token("doc-1", "write"));
    const reader = connect("doc-1", await token("doc-1", "read"));
    assert.deepEqual(await writer.result, { scope: "read-write" });
    assert.deepEqual(await reader.result, { scope: "readonly" });

    writer.doc.getText("t").insert(0, "hello");
    await until(() => reader.doc.getText("t").toString() === "hello");

    reader.doc.getText("t").insert(0, "HACK ");
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.equal(writer.doc.getText("t").toString(), "hello", "the writer never sees the reader's edit");
    const server = collaboration.hocuspocus.documents.get("doc-1");
    assert.equal(server?.getText("t").toString(), "hello");
  });

  it("close() waits for debounced stores, then refuses new connections", async () => {
    const writer = connect("doc-2", await token("doc-2", "write"));
    await writer.result;
    writer.doc.getText("t").insert(0, "saved on shutdown");
    await until(() => collaboration.hocuspocus.documents.get("doc-2")?.getText("t").toString() === "saved on shutdown");

    // The 2s store debounce hasn't fired, so nothing for doc-2 is stored yet.
    assert.equal(storage.data.has("doc-2"), false);
    await collaboration.close();
    assert.equal(textOf(storage.data.get("doc-2")), "saved on shutdown");
    assert.equal(textOf(storage.data.get("doc-1")), "hello");

    const late = connect("doc-3", await token("doc-3", "write"));
    const outcome = await Promise.race([
      late.result,
      new Promise((resolve) => setTimeout(() => resolve("no connection"), 500)),
    ]);
    assert.equal(outcome, "no connection");
  });
});
