import { generateHTML } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { renderDocument } from "./serialize";

const doc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Title" }] },
    { type: "paragraph", content: [{ type: "text", text: "Hello" }] },
    { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "One" }] }] }] },
  ],
};

describe("renderDocument", () => {
  it("carries the same text and block tags as generateHTML", () => {
    const reference = generateHTML(doc, editorExtensions);
    const html = renderDocument(doc);
    for (const text of ["Title", "Hello", "One"]) {
      expect(reference).toContain(text);
      expect(html).toContain(text);
    }
    expect(reference).toContain("<h1");
    expect(html).toContain("<h1");
    expect(reference).toContain("<ul");
    expect(html).toContain("<ul");
  });
});
