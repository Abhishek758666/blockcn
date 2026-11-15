import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import {
  blockNameAtCursor,
  isPresenceIdle,
  nextFollow,
  readPresentUsers,
  shouldStopFollow,
} from "@/components/editor/collaboration/presenceUsers";
import { deriveSyncStatus } from "@/components/editor/collaboration/syncStatus";

describe("presence users", () => {
  const states = new Map([
    [2, { user: { name: "Grace", color: "#22c55e" }, cursor: { head: { item: 1 } } }],
    [1, { user: { name: "Ada", color: "#ef4444" }, cursor: null }],
    [3, { user: { color: "#000" } }],
  ]);

  it("lists named users with the local client first and drops a user with no name", () => {
    const users = readPresentUsers(states, 1);
    expect(users.map((user) => user.name)).toEqual(["Ada", "Grace"]);
    expect(users[0]?.isSelf).toBe(true);
    expect(users[1]?.cursor).toEqual({ head: { item: 1 } });
  });

  it("fades a user after the idle window", () => {
    expect(isPresenceIdle(0, 5 * 60 * 1000, 5 * 60 * 1000)).toBe(true);
    expect(isPresenceIdle(0, 5 * 60 * 1000 - 1, 5 * 60 * 1000)).toBe(false);
  });

  it("starts and stops follow, and typing or Escape ends it", () => {
    expect(nextFollow(null, 2)).toBe(2);
    expect(nextFollow(2, 2)).toBeNull();
    expect(shouldStopFollow("Escape")).toBe(true);
    expect(shouldStopFollow("a")).toBe(true);
    expect(shouldStopFollow("Backspace")).toBe(true);
    expect(shouldStopFollow("ArrowLeft")).toBe(false);
    expect(shouldStopFollow("Shift")).toBe(false);
  });

  it("names the top-level block at a caret", () => {
    const doc = new Y.Doc();
    const fragment = doc.getXmlFragment("default");
    const heading = new Y.XmlElement("heading");
    const text = new Y.XmlText();
    doc.transact(() => {
      fragment.insert(0, [heading]);
      heading.insert(0, [text]);
      text.insert(0, "Hello");
    });
    const head = Y.relativePositionToJSON(Y.createRelativePositionFromTypeIndex(text, 1));
    expect(blockNameAtCursor(doc, { head })).toBe("heading");
    expect(blockNameAtCursor(doc, null)).toBeNull();
  });
});

describe("sync status", () => {
  it("maps the socket and pending updates onto one label", () => {
    expect(deriveSyncStatus({ connection: "connecting", synced: false, pendingChanges: 0 })).toBe("connecting");
    expect(deriveSyncStatus({ connection: "reconnecting", synced: true, pendingChanges: 0 })).toBe("connecting");
    expect(deriveSyncStatus({ connection: "offline", synced: true, pendingChanges: 2 })).toBe("offline");
    expect(deriveSyncStatus({ connection: "unauthorized", synced: false, pendingChanges: 0 })).toBe("offline");
    expect(deriveSyncStatus({ connection: "connected", synced: false, pendingChanges: 0 })).toBe("connected");
    expect(deriveSyncStatus({ connection: "connected", synced: true, pendingChanges: 3 })).toBe("saving");
    expect(deriveSyncStatus({ connection: "connected", synced: true, pendingChanges: 0 })).toBe("saved");
  });
});
