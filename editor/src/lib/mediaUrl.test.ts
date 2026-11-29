import { describe, expect, it } from "vitest";
import { allowedEmbedSrc, safeUrl } from "@/lib/mediaUrl";

describe("safeUrl", () => {
  it.each([
    "https://x.test/a?b=1#c",
    "http://x.test",
    "HTTPS://X.TEST",
    "mailto:a@x.test",
    "tel:+1-555",
    "/abs/path",
    "./rel",
    "../rel",
    "rel/path.html",
    "#anchor",
    "?query=a:b",
    "//cdn.x.test/a.png",
    "data:image/png;base64,AAAA",
    "data:image/webp;base64,AAAA",
  ])("allows %j", (url) => {
    expect(safeUrl(url)).toBe(url);
  });

  it.each([
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    " \t\njavascript:alert(1)",
    "java\tscript:alert(1)",
    "\u0001javascript:alert(1)",
    "&#106;avascript:alert(1)",
    "&#x6a;avascript:alert(1)",
    "javascript&colon;alert(1)",
    "vbscript:msgbox(1)",
    "data:text/html,<script>alert(1)</script>",
    "data:image/svg+xml,<svg onload=alert(1)>",
    "blob:http://x.test/abc",
    "file:///etc/passwd",
    "",
    "   ",
  ])("rejects %j", (url) => {
    expect(safeUrl(url)).toBeNull();
  });

  it("rejects non-strings", () => {
    expect(safeUrl(null)).toBeNull();
    expect(safeUrl(42)).toBeNull();
  });
});

// Audit 2026-11-15 (FIX_PROGRESS "Round 7 audit", S3).
describe("audit 2026-11-15: embeds", () => {
  it("S3 allowedEmbedSrc rejects plain http, as its doc comment says", () => {
    expect(allowedEmbedSrc("http://www.youtube.com/embed/x", ["youtube.com"])).toBeNull();
  });
});
