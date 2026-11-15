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
import { columnsExtensions, isLayoutRepairLeader } from "@/components/editor/addons/columns";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { createCommentExtensions, createCommentThread, replyToThread, threadRange } from "@/components/editor/comments/comments";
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
  {
    permission = "write",
    media = {},
    clientID,
    fragmentOnly = false,
    commenter,
  }: {
    permission?: "read" | "write";
    media?: MediaExtensionsOptions;
    clientID?: number;
    fragmentOnly?: boolean;
    /** Installs the comments add-on as this person (read-only clients may comment). */
    commenter?: string;
  } = {},
): Promise<Client> {
  const doc = new Y.Doc();
  if (clientID != null) doc.clientID = clientID;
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
      fragmentOnly
        ? Collaboration.configure({ fragment: doc.getXmlFragment("default"), provider })
        : Collaboration.configure({ document: doc }),
      CollaborationCaret.configure({ provider, user: { name: room, color: "#3b82f6" } }),
      ...(commenter
        ? createCommentExtensions({ getCurrentUser: () => ({ id: commenter, name: commenter }), canComment: true })
        : []),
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

  it("U21: an edit made while disconnected merges when the client reconnects", async () => {
    const room = `seeded-offline-${Date.now()}`;
    const [a, b] = await Promise.all([connect(room), connect(room)]);
    await until(() => a.synced() && b.synced() && headingCount(a) === 1 && headingCount(b) === 1);
    const closed = new Promise<void>((resolve) => a.provider.on("disconnect", () => resolve()));
    a.provider.disconnect();
    await closed;
    a.editor.commands.insertContentAt(1, "Offline ");
    expect(a.editor.getText()).toContain("Offline");
    expect(b.editor.getText().includes("Offline")).toBe(false);
    void a.provider.connect();
    await until(() => a.editor.getText() === b.editor.getText() && b.editor.getText().includes("Offline"));
    expect(a.editor.getJSON()).toEqual(b.editor.getJSON());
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

  it("U1: two collaborators share comment threads, and a late joiner loads them from the server", async () => {
    const room = `seeded-comments-${Date.now()}`;
    const [a, b] = await Promise.all([connect(room, { commenter: "Ada" }), connect(room, { commenter: "Grace" })]);
    await until(() => headingCount(a) === 1 && headingCount(b) === 1);
    const thread = createCommentThread(a.editor, "Is this the right title?", { from: 1, to: 8 })!;
    expect(thread).not.toBeNull();
    await until(() => Boolean(b.editor.storage.comment.store?.get(thread.id)) && threadRange(b.editor.state.doc, thread.id) !== null);
    const range = threadRange(b.editor.state.doc, thread.id)!;
    expect(b.editor.state.doc.textBetween(range.from, range.to)).toBe("Welcome");
    replyToThread(b.editor, thread.id, "Yes");
    await until(() => a.editor.storage.comment.store?.get(thread.id)?.comments.length === 2);

    const late = await connect(room, { commenter: "Linus" });
    await until(() => late.synced() && late.editor.storage.comment.store?.get(thread.id)?.comments.length === 2);
    expect(late.editor.storage.comment.store!.get(thread.id)!.comments.map((comment) => comment.author.name)).toEqual(["Ada", "Grace"]);
    expect(threadRange(late.editor.state.doc, thread.id)).not.toBeNull();
  });

  it("U1: the server drops comments from a read-only client even when canComment allows them locally", async () => {
    const room = `seeded-comments-ro-${Date.now()}`;
    const writer = await connect(room, { commenter: "Ada" });
    await until(() => headingCount(writer) === 1);
    const reader = await connect(room, { permission: "read", commenter: "Viewer" });
    await until(() => reader.synced() && headingCount(reader) === 1);
    const thread = createCommentThread(reader.editor, "Can I?", { from: 1, to: 8 });
    expect(thread).not.toBeNull();
    writer.editor.commands.insertContentAt(writer.editor.state.doc.content.size - 1, "marker");
    await until(() => reader.editor.getText().includes("marker"));
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(writer.editor.storage.comment.store!.list()).toEqual([]);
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

  it("R2: a read-only client with the lowest clientID never repairs; the editable client does", async () => {
    const room = `seeded-repair-${Date.now()}`;
    const reader = await connect(room, { permission: "read", clientID: 1 });
    const writer = await connect(room, { clientID: 2 });
    await until(() => reader.synced() && writer.synced() && reader.readOnly());
    await until(() => columnWidths(reader).join() === "50,50" && columnWidths(writer).join() === "50,50");
    await until(
      () =>
        repairFlag(writer, reader.doc.clientID) === false &&
        repairFlag(writer, writer.doc.clientID) === true &&
        isLayoutRepairLeader(writer.editor) &&
        !isLayoutRepairLeader(reader.editor),
    );
    expect(reader.doc.clientID).toBeLessThan(writer.doc.clientID);

    const raw = await openRaw(room);
    await until(() => raw.synced());
    setSharedColumnWidth(raw.doc, 30);
    await until(() => columnWidths(reader).join() === "50,50" && columnWidths(writer).join() === "50,50");
    expect(writer.editor.getJSON()).toEqual(reader.editor.getJSON());
    raw.provider.destroy();
  });

  it("R2: a fragment-only collaboration config repairs a remote layout", async () => {
    const room = `seeded-fragment-${Date.now()}`;
    const editor = await connect(room, { clientID: 4, fragmentOnly: true });
    await until(() => editor.synced() && columnWidths(editor).join() === "50,50");
    expect(isLayoutRepairLeader(editor.editor)).toBe(true);

    const raw = await openRaw(room);
    await until(() => raw.synced());
    setSharedColumnWidth(raw.doc, 30);
    await until(() => columnWidths(editor).join() === "50,50");
    raw.provider.destroy();
  });

  it("R2: when the layout leader disconnects, the next eligible client takes over", async () => {
    const room = `seeded-handover-${Date.now()}`;
    const leader = await connect(room, { clientID: 1 });
    const follower = await connect(room, { clientID: 2 });
    await until(() => leader.synced() && follower.synced());
    await until(() => columnWidths(leader).join() === "50,50" && columnWidths(follower).join() === "50,50");
    await until(() => isLayoutRepairLeader(leader.editor) && !isLayoutRepairLeader(follower.editor));

    leader.provider.destroy();
    await until(() => isLayoutRepairLeader(follower.editor));

    const raw = await openRaw(room);
    await until(() => raw.synced());
    setSharedColumnWidth(raw.doc, 30);
    await until(() => columnWidths(follower).join() === "50,50");
    raw.provider.destroy();
  });
});

function columnWidths(client: Client): number[] {
  const columns = blocks(client).find((node) => node.type === "columns");
  return (columns?.content ?? []).map((column) => Number(column.attrs?.width));
}

function repairFlag(client: Client, clientID: number): boolean | undefined {
  const state = client.provider.awareness?.getStates().get(clientID) as
    | { blockcnRepair?: { eligible?: boolean } }
    | undefined;
  return state?.blockcnRepair?.eligible;
}

async function openRaw(room: string) {
  const doc = new Y.Doc();
  let synced = false;
  const token = await signCollabToken({ room, permission: "write" }, SECRET);
  const provider = new HocuspocusProvider({
    url,
    name: room,
    document: doc,
    token,
    onSynced: () => (synced = true),
  });
  return { doc, provider, synced: () => synced };
}

function setSharedColumnWidth(doc: Y.Doc, width: number) {
  doc.transact(() => {
    const walk = (parent: Y.XmlFragment | Y.XmlElement) => {
      for (let index = 0; index < parent.length; index += 1) {
        const child = parent.get(index);
        if (!(child instanceof Y.XmlElement)) continue;
        if (child.nodeName === "column") child.setAttribute("width", String(width));
        walk(child);
      }
    };
    walk(doc.getXmlFragment("default"));
  });
}
