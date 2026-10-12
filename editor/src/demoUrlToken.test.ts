import { afterEach, describe, expect, it } from "vitest";
import { takeUrlParam } from "@/demoUrlToken";
import indexHtml from "../index.html?raw";

afterEach(() => window.history.replaceState(null, "", "/"));

describe("takeUrlParam", () => {
  it("returns the token and strips it from the URL, keeping other params and the hash", () => {
    window.history.replaceState({ keep: 1 }, "", "/?room=demo&token=secret.jwt&dir=rtl#h");
    expect(takeUrlParam("token")).toBe("secret.jwt");
    expect(window.location.search).toBe("?room=demo&dir=rtl");
    expect(window.location.hash).toBe("#h");
    expect(window.location.href).not.toContain("secret");
    expect(window.history.state).toEqual({ keep: 1 });
  });

  it("returns null and leaves the URL alone without the param", () => {
    window.history.replaceState(null, "", "/?room=demo");
    expect(takeUrlParam("token")).toBeNull();
    expect(window.location.search).toBe("?room=demo");
  });

  it("the demo page sends no Referer", () => {
    expect(indexHtml).toMatch(/<meta name="referrer" content="no-referrer"\s*\/?>/);
  });
});
