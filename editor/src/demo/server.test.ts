import { describe, expect, it } from "vitest";
import { demoServerEndpoints, demoServerOrigin } from "./server";

describe("demo server endpoints", () => {
  it("keeps local dev on this origin when nothing is configured", () => {
    const endpoints = demoServerEndpoints({});
    expect(endpoints.origin).toBeNull();
    expect(endpoints.ai).toBeUndefined();
    expect(endpoints.upload).toBeUndefined();
    expect(endpoints.collab).toBe("ws://localhost:8001/collaboration");
  });

  it("derives every path from one API origin", () => {
    const endpoints = demoServerEndpoints({ VITE_API_URL: "https://api.blockcn.dev/" });
    expect(endpoints).toMatchObject({
      origin: "https://api.blockcn.dev",
      ai: "https://api.blockcn.dev/api/ai",
      upload: "https://api.blockcn.dev/api/upload",
      unfurl: "https://api.blockcn.dev/api/unfurl",
      collab: "wss://api.blockcn.dev/collaboration",
      versions: "https://api.blockcn.dev/api/versions",
    });
  });

  it("takes the origin from an upload or collab URL and lets a specific URL win", () => {
    expect(demoServerOrigin({ VITE_UPLOAD_URL: "https://api.blockcn.dev/api/upload" })).toBe(
      "https://api.blockcn.dev",
    );
    const endpoints = demoServerEndpoints({
      VITE_COLLAB_URL: "wss://api.blockcn.dev/collaboration",
      VITE_AI_URL: "https://ai.example/api/ai",
    });
    expect(endpoints.ai).toBe("https://ai.example/api/ai");
    expect(endpoints.upload).toBe("https://api.blockcn.dev/api/upload");
    expect(endpoints.collab).toBe("wss://api.blockcn.dev/collaboration");
  });

  it("uses the public API for a page hosted on blockcn.dev", () => {
    expect(demoServerOrigin({}, "playground.blockcn.dev")).toBe("https://api.blockcn.dev");
    expect(demoServerOrigin({}, "blockcn.dev")).toBe("https://api.blockcn.dev");
    expect(demoServerOrigin({}, "localhost")).toBeNull();
    expect(demoServerEndpoints({}, "playground.blockcn.dev").ai).toBe("https://api.blockcn.dev/api/ai");
  });
});
