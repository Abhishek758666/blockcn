import { cleanup, render, screen } from "@testing-library/react";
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

/** Just enough of a session for the presence list: an awareness with one user. */
function fakeSession(): CollaborationSession {
  const states = new Map([[1, { user: { name: "Ada", color: "#ef4444" } }]]);
  const awareness = { clientID: 1, getStates: () => states, on() {}, off() {} };
  return { provider: { awareness }, doc: {} } as unknown as CollaborationSession;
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
});
