import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

type Config = {
  token: () => Promise<string>;
  onAuthenticationFailed: (data: { reason: string }) => void;
  onAuthenticated: (data: { scope: string }) => void;
};
const instances: { config: Config; sendToken: ReturnType<typeof vi.fn> }[] = [];

vi.mock("@hocuspocus/provider", () => ({
  WebSocketStatus: { Connecting: "connecting", Connected: "connected", Disconnected: "disconnected" },
  HocuspocusProvider: class {
    config: Config;
    sendToken = vi.fn(async () => {
      await this.config.token();
    });
    constructor(config: Config) {
      this.config = config;
      instances.push(this);
    }
    destroy() {}
  },
}));

const { useCollaboration } = await import("@/components/editor/collaboration/useCollaboration");

afterEach(() => {
  instances.length = 0;
});

describe("useCollaboration token refresh", () => {
  it("re-sends a fresh token from the token function when the server says token-expired", async () => {
    const token = vi.fn().mockResolvedValueOnce("old").mockResolvedValue("fresh");
    const onFailed = vi.fn();
    const { result } = renderHook(() =>
      useCollaboration({ url: "ws://x", room: "r", token, onAuthenticationFailed: onFailed }),
    );
    const provider = instances.at(-1)!;
    await act(async () => provider.config.onAuthenticationFailed({ reason: "token-expired" }));
    expect(provider.sendToken).toHaveBeenCalledTimes(1);
    expect(token).toHaveBeenCalled();
    // Still retrying, so not reported as unauthorized yet.
    expect(result.current.connection).not.toBe("unauthorized");
    expect(onFailed).not.toHaveBeenCalled();

    await act(async () => provider.config.onAuthenticated({ scope: "read-write" }));
    expect(result.current.authError).toBeNull();
  });

  it("gives up after two refresh attempts in a row", async () => {
    const onFailed = vi.fn();
    const { result } = renderHook(() =>
      useCollaboration({ url: "ws://x", room: "r", token: async () => "t", onAuthenticationFailed: onFailed }),
    );
    const provider = instances.at(-1)!;
    for (let i = 0; i < 3; i++) {
      await act(async () => provider.config.onAuthenticationFailed({ reason: "token-expired" }));
    }
    expect(provider.sendToken).toHaveBeenCalledTimes(2);
    expect(onFailed).toHaveBeenCalledWith("token-expired");
    expect(result.current.connection).toBe("unauthorized");
  });

  it("does not retry a static string token or other reasons", async () => {
    renderHook(() => useCollaboration({ url: "ws://x", room: "r", token: "static" }));
    const provider = instances.at(-1)!;
    await act(async () => provider.config.onAuthenticationFailed({ reason: "token-expired" }));
    await act(async () => provider.config.onAuthenticationFailed({ reason: "room-mismatch" }));
    expect(provider.sendToken).not.toHaveBeenCalled();
  });
});
