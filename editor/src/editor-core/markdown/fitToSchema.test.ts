import { getSchema, type JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { createEditorExtensions } from "../schema/extensions";
import { fitToSchema } from "./fitToSchema";

const schema = getSchema(createEditorExtensions());
const text = (value: string): JSONContent => ({ type: "text", text: value });
const valid = (doc: JSONContent) => schema.nodeFromJSON(doc).check();

describe("fitToSchema", () => {
  it("splits a text block around a block node inside it", () => {
    const doc = { type: "doc", content: [{ type: "paragraph", content: [text("before "), { type: "horizontalRule" }, text(" after")] }] };
    const fitted = fitToSchema(doc, schema);
    expect(fitted.content).toEqual([
      { type: "paragraph", content: [text("before ")] },
      { type: "horizontalRule" },
      { type: "paragraph", content: [text(" after")] },
    ]);
    expect(() => valid(fitted)).not.toThrow();
  });

  it("drops whitespace-only pieces left by the split", () => {
    const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "horizontalRule" }, text("  "), { type: "horizontalRule" }] }] };
    expect(fitToSchema(doc, schema).content).toEqual([{ type: "horizontalRule" }, { type: "horizontalRule" }]);
  });

  it("turns a heading that opens a list item into the paragraph the item needs", () => {
    const doc = {
      type: "doc",
      content: [{ type: "bulletList", content: [{ type: "listItem", content: [{ type: "heading", attrs: { level: 1 }, content: [text("Title")] }] }] }],
    };
    const fitted = fitToSchema(doc, schema);
    expect(fitted.content?.[0]?.content?.[0]?.content?.[0]).toEqual({ type: "paragraph", content: [text("Title")] });
    expect(() => valid(fitted)).not.toThrow();
  });

  it("gives an empty document its required paragraph", () => {
    const fitted = fitToSchema({ type: "doc", content: [] }, schema);
    expect(fitted.content).toMatchObject([{ type: "paragraph" }]);
    expect(() => valid(fitted)).not.toThrow();
    expect(fitToSchema({ type: "doc" }, schema).content).toMatchObject([{ type: "paragraph" }]);
  });

  it("returns a document that already fits unchanged", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [text("Hi")] },
        { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [text("a")] }] }] },
      ],
    };
    expect(fitToSchema(doc, schema)).toBe(doc);
  });

  it("leaves node types it does not know for the unknown-node wrapping", () => {
    const doc = { type: "doc", content: [{ type: "someAddonBlock", content: [text("x")] }] };
    expect(fitToSchema(doc, schema)).toBe(doc);
  });
});
