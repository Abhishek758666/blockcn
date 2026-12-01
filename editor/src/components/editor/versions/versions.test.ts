import { Editor } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { diffDocuments } from "./versionDiff";
import { createVersionExtensions, versionsOf } from "./versionExtension";
import { createMemoryVersionStore } from "./versionStore";
import type { VersionAuthor, VersionStorage } from "./versionTypes";
import { syncedEvent, type VersionsOptions } from "./versionHandle";

const ada: VersionAuthor = { id: "ada", name: "Ada" };
const editors: Editor[] = [];

afterEach(() => {
  while (editors.length) editors.pop()?.destroy();
});

function mount(storage: VersionStorage, options: Partial<VersionsOptions> = {}, content = "<p>Hello</p>") {
  const editor = new Editor({
    extensions: [
      ...createEditorExtensions(),
      ...createVersionExtensions({
        storage,
        intervalMs: 0,
        snapshotOnCreate: false,
        getCurrentUser: () => ada,
        ...options,
      }),
    ],
    content,
  });
  editors.push(editor);
  return editor;
}

async function until(check: () => boolean | Promise<boolean>, ms = 2000): Promise<void> {
  const start = Date.now();
  for (;;) {
    if (await check()) return;
    if (Date.now() - start > ms) throw new Error("timed out");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe("version diff", () => {
  it("highlights an insertion between two documents", () => {
    const before = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }] };
    const after = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello world" }] }] };
    expect(diffDocuments(before, after)).toEqual([
      { type: "equal", text: "Hello" },
      { type: "insert", text: " world" },
    ]);
  });
});

describe("versions", () => {
  it("restores a JSON snapshot in one undo step", async () => {
    const storage = createMemoryVersionStore();
    const editor = mount(storage);
    const version = await versionsOf(editor)!.save();
    editor.commands.insertContent(" world");
    expect(editor.getText()).toContain("world");
    expect(await versionsOf(editor)!.restore(version!.id)).toBe(true);
    expect(editor.getText()).toBe("Hello");
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getText()).toContain("world");
  });

  it("saves another snapshot after the interval when the document changed", async () => {
    const storage = createMemoryVersionStore();
    const editor = mount(storage, { intervalMs: 30, snapshotOnCreate: true });
    await until(async () => (await storage.list()).length === 1);
    editor.commands.insertContent("More");
    await until(async () => (await storage.list()).length === 2);
    expect(editor.getText()).toContain("More");
  });

  it("keeps a named version when it drops older ones past the cap", async () => {
    const storage = createMemoryVersionStore();
    const editor = mount(storage, { maxVersions: 2 });
    const versions = versionsOf(editor)!;
    const first = await versions.save();
    expect(await versions.rename(first!.id, "Kept")).toBe(true);
    await versions.save();
    await versions.save();
    const list = await storage.list();
    expect(list).toHaveLength(2);
    expect(list.map((version) => version.name)).toContain("Kept");
  });

  it("does not restore while the editor is read-only", async () => {
    const editor = mount(createMemoryVersionStore());
    const version = await versionsOf(editor)!.save();
    editor.setEditable(false);
    expect(await versionsOf(editor)!.restore(version!.id)).toBe(false);
  });

  it("K15 reports a storage failure from rename and remove instead of rejecting", async () => {
    const storage = createMemoryVersionStore();
    const failing: VersionStorage = {
      list: () => storage.list(),
      get: (id) => storage.get(id),
      save: async (version) => {
        if (version.name === "Broken") throw new Error("disk full");
        await storage.save(version);
      },
      delete: async () => {
        throw new Error("disk full");
      },
    };
    const editor = mount(failing);
    const versions = versionsOf(editor)!;
    const saved = await versions.save();
    expect(await versions.rename(saved!.id, "Broken")).toBe(false);
    expect(versions.getError()).toBe("disk full");
    expect((await storage.list())[0]?.name).toBeNull();
    expect(await versions.remove(saved!.id)).toBe(false);
    expect(versions.getError()).toBe("disk full");
    expect(await storage.list()).toHaveLength(1);
    expect(await versions.rename(saved!.id, "Kept")).toBe(true);
    expect(versions.getError()).toBeNull();
    expect((await storage.list())[0]?.name).toBe("Kept");
  });

  it("K24 does not store the same snapshot again when the document is opened twice", async () => {
    const storage = createMemoryVersionStore();
    mount(storage, { snapshotOnCreate: true });
    await until(async () => (await storage.list()).length === 1);
    mount(storage, { snapshotOnCreate: true });
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(await storage.list()).toHaveLength(1);
    mount(storage, { snapshotOnCreate: true }, "<p>Changed</p>");
    await until(async () => (await storage.list()).length === 2);
  });
});

describe("snapshot sync events", () => {
  it("R6 treats y-websocket and y-webrtc sync payloads as synced", async () => {
    expect(syncedEvent(true)).toBe(true);
    expect(syncedEvent({ state: true })).toBe(true);
    expect(syncedEvent({ synced: true })).toBe(true);
    expect(syncedEvent({ state: false })).toBe(false);
    expect(syncedEvent({ synced: false })).toBe(false);
    expect(syncedEvent(undefined)).toBe(false);

    const storage = createMemoryVersionStore();
    const listeners = new Map<string, Set<(payload: unknown) => void>>();
    const provider = {
      on(event: string, listener: (payload: unknown) => void) {
        const set = listeners.get(event) ?? new Set();
        set.add(listener);
        listeners.set(event, set);
      },
      off(event: string, listener: (payload: unknown) => void) {
        listeners.get(event)?.delete(listener);
      },
    };
    const doc = new Y.Doc();
    const editor = new Editor({
      extensions: [
        ...createEditorExtensions({ history: false }),
        Collaboration.configure({ document: doc, provider: provider as never }),
        ...createVersionExtensions({
          storage,
          intervalMs: 0,
          snapshotOnCreate: true,
          getCurrentUser: () => ada,
        }),
      ],
      content: "<p>Hello</p>",
    });
    editors.push(editor);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(await storage.list()).toHaveLength(0);
    for (const listener of listeners.get("synced") ?? []) listener(true);
    await until(async () => (await storage.list()).length === 1);
  });
});

describe("versions with collaboration", () => {
  function linked(gc = false) {
    const a = new Y.Doc({ gc });
    const b = new Y.Doc({ gc });
    a.on("update", (update: Uint8Array, origin: unknown) => {
      if (origin !== "remote") Y.applyUpdate(b, update, "remote");
    });
    b.on("update", (update: Uint8Array, origin: unknown) => {
      if (origin !== "remote") Y.applyUpdate(a, update, "remote");
    });
    return [a, b] as const;
  }

  function collabEditor(doc: Y.Doc, storage: VersionStorage) {
    const editor = new Editor({
      extensions: [
        ...createEditorExtensions({ history: false }),
        Collaboration.configure({ document: doc }),
        ...createVersionExtensions({
          storage,
          intervalMs: 0,
          snapshotOnCreate: false,
          getCurrentUser: () => ada,
        }),
      ],
    });
    editors.push(editor);
    return editor;
  }

  it("turns garbage collection off and round-trips a Yjs snapshot", async () => {
    const doc = new Y.Doc();
    expect(doc.gc).toBe(true);
    const editor = collabEditor(doc, createMemoryVersionStore());
    expect(doc.gc).toBe(false);
    editor.commands.setContent("<p>Hello</p>");
    const version = await versionsOf(editor)!.save();
    expect(version?.kind).toBe("yjs");
    editor.commands.insertContent(" world");
    expect(await versionsOf(editor)!.restore(version!.id)).toBe(true);
    expect(editor.getText()).toBe("Hello");
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getText()).toContain("world");
  });

  it("restores on one client and the other client sees it", async () => {
    const [docA, docB] = linked(false);
    const adaEditor = collabEditor(docA, createMemoryVersionStore());
    const grace = collabEditor(docB, createMemoryVersionStore());
    adaEditor.commands.setContent("<p>Hello</p>");
    expect(grace.getText()).toBe("Hello");
    const version = await versionsOf(adaEditor)!.save();
    adaEditor.commands.insertContent("!");
    expect(grace.getText()).toContain("!");
    expect(await versionsOf(adaEditor)!.restore(version!.id)).toBe(true);
    expect(adaEditor.getText()).toBe("Hello");
    expect(grace.getText()).toBe("Hello");
  });
});
