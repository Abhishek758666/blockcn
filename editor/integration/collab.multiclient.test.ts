// @vitest-environment node
// Node environment so server-side libraries (jose, ws) load their Node builds;
// the headless editors get a DOM from ./dom.ts.
import "./dom";
// Several real HocuspocusProvider clients, each with a headless blockcn editor,
// against the example server's collaboration code (../server/src) on a real
// HTTP/WebSocket port. Lives in the editor package because it needs the
// editor's extensions; the server package has no DOM/JSX toolchain.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Editor, type JSONContent } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { Slice } from "@tiptap/pm/model";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createMediaExtensions, type MediaExtensionsOptions } from "@/components/editor/mediaExtensions";
import { getUploadManager } from "@/components/editor/mediaUpload";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import type { UploadFileFn, UploadFileResult } from "@/lib/mediaUpload";
import { COLLABORATION_PATH, createCollaboration, type Collaboration as ServerCollaboration } from "../../server/src/collaboration";
import { signCollabToken } from "../../server/src/collab/auth";
import type { Storage } from "../../server/src/collab/storage";
import type { SeedJSON } from "../../server/src/collab/seed";

const SECRET = "integration-secret-that-is-32-chars-long!";
const WELCOME: SeedJSON = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Welcome" }] },
    {
      type: "columns",
      content: [
        { type: "column", attrs: { width: 50 }, content: [{ type: "paragraph", content: [{ type: "text", text: "L" }] }] },
        { type: "column", attrs: { width: 50 }, content: [{ type: "paragraph", content: [{ type: "text", text: "R" }] }] },
      ],
    },
    { type: "image" },
    { type: "paragraph" },
  ],
};

class MemoryStorage implements Storage {
  data = new Map<string, Uint8Array>();
  async load(name: string) {
    return this.data.get(name) ?? null;
  }
  async store(name: string, update: Uint8Array) {
    this.data.set(name, update);
  }
}

function until(check: () => boolean, ms = 4000): Promise<void> {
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

interface Client {
  editor: Editor;
  provider: HocuspocusProvider;
  doc: Y.Doc;
  synced: () => boolean;
  readOnly: () => boolean;
}

let server: Server;
let collaboration: ServerCollaboration;
let url: string;
const clients: Client[] = [];

beforeAll(async () => {
  collaboration = createCollaboration({
    storage: new MemoryStorage(),
    auth: { secret: SECRET, allowAnonymous: false },
    seed: (room) => (room.startsWith("seeded") ? WELCOME : null),
  });
  server = createServer();
  collaboration.attach(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}${COLLABORATION_PATH}`;
});

afterEach(() => {
  for (const client of clients.splice(0)) {
    client.editor.destroy();
    client.provider.destroy();
  }
});

afterAll(async () => {
  await collaboration.close();
  await new Promise((resolve) => server.close(resolve));
});

async function connect(
  room: string,
  { permission = "write", media = {} }: { permission?: "read" | "write"; media?: MediaExtensionsOptions } = {},
): Promise<Client> {
  const doc = new Y.Doc();
  let synced = false;
  let readOnly = false;
  const token = await signCollabToken({ room, permission }, SECRET);
  const provider = new HocuspocusProvider({
    url,
    name: room,
    document: doc,
    token,
    onSynced: () => (synced = true),
    onAuthenticated: ({ scope }) => (readOnly = scope === "readonly"),
  });
  const editor = new Editor({
    editable: permission === "write",
    extensions: [
      ...createEditorExtensions({ history: false }),
      ...createMediaExtensions(media),
      ...columnsExtensions,
      Collaboration.configure({ document: doc }),
      CollaborationCaret.configure({ provider, user: { name: room, color: "#3b82f6" } }),
    ],
  });
  const client = { editor, provider, doc, synced: () => synced, readOnly: () => readOnly };
  clients.push(client);
  return client;
}

const blocks = (client: Client) => (client.editor.getJSON() as JSONContent).content ?? [];
const headingCount = (client: Client) => blocks(client).filter((node) => node.type === "heading").length;
const image = new File(["png"], "cat.png", { type: "image/png" });

function controlledUpload() {
  const calls: { resolve(result: UploadFileResult): void }[] = [];
  const uploadFile: UploadFileFn = () => new Promise((resolve) => calls.push({ resolve }));
  return { calls, uploadFile };
}

describe("multi-client collaboration (real server)", () => {
  it("C2: seeds a new room exactly once when three clients join at the same moment", async () => {
    const room = `seeded-${Date.now()}`;
    const [a, b, c] = await Promise.all([connect(room), connect(room), connect(room)]);
    await until(() => [a, b, c].every((client) => client.synced()));
    await until(() => [a, b, c].every((client) => headingCount(client) === 1));
    await new Promise((resolve) => setTimeout(resolve, 150));
    for (const client of [a, b, c]) {
      expect(headingCount(client)).toBe(1);
      expect(client.editor.getText()).toContain("Welcome");
    }
  });

  it("concurrent edits from two clients converge", async () => {
    const room = `seeded-edit-${Date.now()}`;
    const [a, b] = await Promise.all([connect(room), connect(room)]);
    await until(() => headingCount(a) === 1 && headingCount(b) === 1);
    a.editor.commands.insertContentAt(1, "Alpha ");
    b.editor.commands.insertContentAt(b.editor.state.doc.content.size - 1, "Omega");
    await until(() => a.editor.getText() === b.editor.getText() && a.editor.getText().includes("Omega"));
    expect(a.editor.getText()).toContain("Alpha Welcome");
    expect(b.editor.getText()).toContain("Alpha Welcome");
    expect(a.editor.getJSON()).toEqual(b.editor.getJSON());
  });

  it("C1: without an upload endpoint, pasted files and blob: srcs never reach other clients", async () => {
    const room = `seeded-blob-${Date.now()}`;
    const [a, b] = await Promise.all([connect(room), connect(room)]);
    await until(() => headingCount(a) === 1 && headingCount(b) === 1);
    const pasted = a.editor.view.someProp("handlePaste", (handler) =>
      handler(
        a.editor.view,
        { clipboardData: { files: [image], getData: () => "" } } as unknown as ClipboardEvent,
        Slice.empty,
      ),
    );
    expect(pasted).toBe(true);
    expect(getUploadManager(a.editor)!.getNotices()).toHaveLength(1);
    a.editor.commands.insertContentAt(0, { type: "image", attrs: { src: "blob:http://localhost/abc" } });
    a.editor.commands.insertContentAt(0, { type: "paragraph", content: [{ type: "text", text: "marker" }] });
    await until(() => b.editor.getText().includes("marker"));
    expect(JSON.stringify(b.editor.getJSON())).not.toContain("blob:");
    expect(JSON.stringify(a.editor.getJSON())).not.toContain("blob:");
  });

  it("C3: a collaborator's upload shows as foreign, can't be taken over, and goes stale when they leave", async () => {
    const room = `seeded-upload-${Date.now()}`;
    const { calls, uploadFile } = controlledUpload();
    const a = await connect(room, { media: { uploadFile } });
    const b = await connect(room, { media: { uploadFile: controlledUpload().uploadFile } });
    await until(() => headingCount(a) === 1 && headingCount(b) === 1);
    // Both see each other in awareness.
    await until(() => b.provider.awareness!.getStates().has(a.doc.clientID));

    const imagePos = (client: Client) => {
      let found = -1;
      client.editor.state.doc.forEach((node, offset) => {
        if (found < 0 && node.type.name === "image") found = offset;
      });
      return found;
    };
    const id = getUploadManager(a.editor)!.uploadToNode(imagePos(a), image);
    expect(id).not.toBeNull();
    await until(() => blocks(b).some((node) => node.attrs?.uploadId === id));

    const bManager = getUploadManager(b.editor)!;
    const remoteAttrs = () => blocks(b).find((node) => node.type === "image")!.attrs!;
    expect(remoteAttrs().uploaderClientId).toBe(a.doc.clientID);
    expect(bManager.placeholderStatus(remoteAttrs()).kind).toBe("foreign");
    expect(bManager.uploadToNode(imagePos(b), image)).toBeNull();

    // The uploader leaves mid-upload: B now treats the block as an empty one.
    a.provider.destroy();
    await until(() => !b.provider.awareness!.getStates().has(a.doc.clientID));
    expect(bManager.placeholderStatus(remoteAttrs()).kind).toBe("stale");
    expect(bManager.uploadToNode(imagePos(b), image)).not.toBeNull();
    // A's late result can't land anywhere now.
    calls[0].resolve({ url: "https://cdn.test/late.png" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(JSON.stringify(b.editor.getJSON())).not.toContain("late.png");
  });

  it("C5: a read-only client's edits (text and column widths) are dropped by the server", async () => {
    const room = `seeded-readonly-${Date.now()}`;
    const writer = await connect(room);
    const reader = await connect(room, { permission: "read" });
    await until(() => headingCount(writer) === 1 && headingCount(reader) === 1 && reader.readOnly());
    expect(reader.editor.isEditable).toBe(false);

    // Programmatic changes bypass the UI; the server still must ignore them.
    reader.editor.commands.insertContentAt(1, "HACK ");
    let columnsPos = -1;
    reader.editor.state.doc.forEach((node, offset) => {
      if (node.type.name === "columns") columnsPos = offset;
    });
    reader.editor.view.dispatch(reader.editor.state.tr.setNodeAttribute(columnsPos + 1, "width", 80));

    writer.editor.commands.insertContentAt(1, "Real ");
    await until(() => reader.editor.getText().includes("Real"));
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(writer.editor.getText()).not.toContain("HACK");
    const columns = blocks(writer).find((node) => node.type === "columns")!;
    expect(columns.content?.map((column) => column.attrs?.width)).toEqual([50, 50]);
  });
});
