import { describe, expect, it } from "vitest";
import { ANALYTICS_PROXY_PATH, analyticsApiHost, playgroundProjectToken } from "./analytics";

describe("analytics API host", () => {
  it("keeps PostHog Cloud off the browser", () => {
    expect(analyticsApiHost(undefined)).toBe(ANALYTICS_PROXY_PATH);
    expect(analyticsApiHost("https://us.i.posthog.com")).toBe("/ingest");
    expect(analyticsApiHost("https://us.i.posthog.com/")).toBe("/ingest");
    expect(analyticsApiHost("https://eu.i.posthog.com")).toBe("/ingest");
  });

  it("uses a host that is already a proxy", () => {
    expect(analyticsApiHost("https://events.example.com")).toBe("https://events.example.com");
  });
});

describe("playground project token", () => {
  it("reads the React guide's variable first, and ignores a placeholder", () => {
    expect(playgroundProjectToken({ VITE_POSTHOG_PROJECT_TOKEN: "phc_from_docs", VITE_POSTHOG_KEY: "phc_other" })).toBe(
      "phc_from_docs",
    );
    expect(playgroundProjectToken({ VITE_POSTHOG_KEY: "phc_legacy" })).toBe("phc_legacy");
    expect(playgroundProjectToken({ NEXT_PUBLIC_POSTHOG_KEY: "phc_next" })).toBe("phc_next");
    expect(playgroundProjectToken({ VITE_POSTHOG_PROJECT_TOKEN: "<ph_project_api_key>" })).toBeUndefined();
  });
});
