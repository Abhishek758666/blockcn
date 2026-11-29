import { describe, expect, it } from "vitest";
import { mediaSerializers } from "../components/editor/mediaSerialize";
import { serializeHtmlBody } from "./export/serialize";
import { allowedEmbedSrc, isPdfFile } from "./mediaUrl";

describe("embeds", () => {
  it("allows a host on the list and rejects the rest", () => {
    const list = ["youtube.com", "files.example.com"];
    expect(allowedEmbedSrc("https://www.youtube.com/embed/abc", list)).toBe("https://www.youtube.com/embed/abc");
    expect(allowedEmbedSrc("https://music.youtube.com/watch", list)).toBe("https://music.youtube.com/watch");
    expect(allowedEmbedSrc("https://evil.com/?next=youtube.com", list)).toBeNull();
    expect(allowedEmbedSrc("javascript:alert(1)", list)).toBeNull();
    expect(allowedEmbedSrc("https://youtube.com/embed/abc", [])).toBeNull();
  });

  it("keeps an embed URL as text instead of an iframe", () => {
    const html = serializeHtmlBody(
      {
        type: "doc",
        content: [{ type: "embedFrame", attrs: { src: "https://www.youtube.com/embed/abc" } }],
      },
      [],
      undefined,
      mediaSerializers,
    );
    expect(html).toContain("youtube.com/embed/abc");
    expect(html).not.toContain("<iframe");
  });

  it("treats a pdf mime or file name as a preview", () => {
    expect(isPdfFile("Report.pdf", null, null)).toBe(true);
    expect(isPdfFile(null, "application/pdf", "https://cdn.example/file")).toBe(true);
    expect(isPdfFile("notes.txt", "text/plain", "https://cdn.example/notes.txt")).toBe(false);
  });
});