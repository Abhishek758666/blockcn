import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { IndexeddbPersistence } from "y-indexeddb";

describe("offline persistence", () => {
  it("reloads an edit from IndexedDB into a new document", async () => {
    const name = `blockcn:room-${Date.now()}`;
    const first = new Y.Doc();
    const store = new IndexeddbPersistence(name, first);
    await store.whenSynced;
    first.getMap("notes").set("title", "Offline");
    await store.destroy();

    const second = new Y.Doc();
    const restored = new IndexeddbPersistence(name, second);
    await restored.whenSynced;
    expect(second.getMap("notes").get("title")).toBe("Offline");
    await restored.clearData();
    first.destroy();
    second.destroy();
  });
});
