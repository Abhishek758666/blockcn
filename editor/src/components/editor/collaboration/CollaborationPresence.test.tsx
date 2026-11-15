import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocketStatus } from "@hocuspocus/provider";
import { CollaborationPresence } from "@/components/editor/collaboration/CollaborationPresence";
import {
  collaborationConnection,
  type CollaborationSession,
} from "@/components/editor/collaboration/useCollaboration";

afterEach(cleanup);

describe("collaborationConnection", () => {
  const state = (status: WebSocketStatus, everConnected = false, authError: string | null = null, online = true) =>
    collaborationConnection({ status, everConnected, authError, online });

  it("separates the first connect from reconnects", () => {
    expect(state(WebSocketStatus.Connecting)).toBe("connecting");
    expect(state(WebSocketStatus.Disconnected)).toBe("connecting");
    expect(state(WebSocketStatus.Connected, true)).toBe("connected");
    expect(state(WebSocketStatus.Connecting, true)).toBe("reconnecting");
    expect(state(WebSocketStatus.Disconnected, true)).toBe("reconnecting");
  });

  it("is offline only when the browser has no network", () => {
    expect(state(WebSocketStatus.Disconnected, true, null, false)).toBe("offline");
    expect(state(WebSocketStatus.Connected, true, null, false)).toBe("connected");
  });

  it("reports an auth failure over the socket status", () => {
    expect(state(WebSocketStatus.Connected, true, "token-expired")).toBe("unauthorized");
  });
});

/** Just enough of a session for the presence list. */
function fakeSession(extra: Array<[number, { user: { name: string; color: string }; cursor?: object | null }]> = []): CollaborationSession {
  const states = new Map<number, { user: { name: string; color: string }; cursor?: object | null }>([
    [1, { user: { name: "Ada", color: "#ef4444" }, cursor: null }],
    ...extra,
  ]);
  const listeners = new Set<() => void>();
  const awareness = {
    clientID: 1,
    getStates: () => states,
    on(_event: string, listener: () => void) {
      listeners.add(listener);
    },
    off(_event: string, listener: () => void) {
      listeners.delete(listener);
    },
  };
  return { provider: { awareness }, doc: new (class {})() } as unknown as CollaborationSession;
}

describe("CollaborationPresence", () => {
  it("shows only a dot when connected, with the full label for screen readers", () => {
    render(<CollaborationPresence session={fakeSession()} status={WebSocketStatus.Connected} connection="connected" />);
    expect(screen.getByRole("status").textContent).toBe("Connected");
    expect(screen.queryByText("Read-only")).toBeNull();
    expect(screen.getByTitle("Ada (you)")).toBeTruthy();
  });

  it("shows reconnecting, no-access and read-only states", () => {
    const { rerender } = render(
      <CollaborationPresence session={fakeSession()} status={WebSocketStatus.Connecting} connection="reconnecting" readOnly />,
    );
    expect(screen.getByRole("status").textContent).toBe("Reconnecting…");
    expect(screen.getByText("Read-only")).toBeTruthy();

    rerender(<CollaborationPresence session={fakeSession()} status={WebSocketStatus.Connected} connection="unauthorized" />);
    expect(screen.getByRole("status").textContent).toBe("No access");
    expect(screen.getByRole("status").getAttribute("title")).toBe("Not authorized for this room");
  });

  it("still works from status alone", () => {
    render(<CollaborationPresence session={fakeSession()} status={WebSocketStatus.Disconnected} />);
    expect(screen.getByRole("status").textContent).toBe("Offline");
  });

  it("follows a remote caret until Escape", () => {
    const scrolled: string[] = [];
    const dom = document.createElement("div");
    const label = document.createElement("div");
    label.className = "collaboration-carets__label";
    label.textContent = "Grace";
    label.scrollIntoView = () => scrolled.push("Grace");
    dom.appendChild(label);
    const editor = { view: { dom } } as unknown as Editor;
    const session = fakeSession([[2, { user: { name: "Grace", color: "#22c55e" }, cursor: { head: {} } }]]);
    render(
      <CollaborationPresence session={session} status={WebSocketStatus.Connected} connection="connected" editor={editor} now={0} />,
    );
    const follow = screen.getByRole("button", { name: "Follow Grace" });
    fireEvent.click(follow);
    expect(follow.getAttribute("aria-pressed")).toBe("true");
    expect(scrolled[0]).toBe("Grace");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(follow.getAttribute("aria-pressed")).toBe("false");
  });

  it("fades a remote user who has been idle", () => {
    const session = fakeSession([[2, { user: { name: "Grace", color: "#22c55e" }, cursor: null }]]);
    const { rerender } = render(
      <CollaborationPresence session={session} status={WebSocketStatus.Connected} connection="connected" now={0} idleAfterMs={1000} />,
    );
    expect(screen.getByRole("button", { name: "Follow Grace" }).getAttribute("data-idle")).toBeNull();
    rerender(
      <CollaborationPresence session={session} status={WebSocketStatus.Connected} connection="connected" now={1000} idleAfterMs={1000} />,
    );
    expect(screen.getByRole("button", { name: "Follow Grace" }).getAttribute("data-idle")).toBe("true");
  });
});
