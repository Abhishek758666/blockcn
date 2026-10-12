import { Editor, type JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { createEditorExtensions } from "./extensions";
import { BLOCKCN_SCHEMA_VERSION, type ContentErrorInfo } from "./contentSchema";

function editorWith(
  content: JSONContent,
  options: Parameters<typeof createEditorExtensions>[0] = {},
) {
  return new Editor({ extensions: createEditorExtensions(options), content });
}

describe("content schema", () => {
  it("round-trips an unknown node instead of dropping it", () => {
    const widget: JSONContent = {
      type: "widget",
      attrs: { kind: "chart" },
      content: [{ type: "text", text: "inside" }],
    };
    const editor = editorWith({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "ok" }] }, widget],
    });
    expect(editor.getJSON().content?.[1]).toEqual(widget);
    expect(editor.getJSON().content?.[0]?.type).toBe("paragraph");
    editor.destroy();
  });

  it("runs a v1 → v2 rename migration before validation", () => {
    const editor = editorWith(
      {
        type: "doc",
        attrs: { schemaVersion: 1 },
        content: [{ type: "note", content: [{ type: "text", text: "hi" }] }],
      },
      {
        migrations: {
          1: (json) => ({
            ...json,
            content: json.content?.map((node) =>
              node.type === "note" ? { ...node, type: "paragraph" } : node,
            ),
          }),
        },
      },
    );
    const json = editor.getJSON();
    expect(json.content?.[0]?.type).toBe("paragraph");
    expect(json.content?.[0]?.content).toEqual([{ type: "text", text: "hi" }]);
    expect(json.attrs?.schemaVersion).toBe(2);
    expect(BLOCKCN_SCHEMA_VERSION).toBeGreaterThan(0);
    editor.destroy();
  });

  it("fires onContentError for content that is still invalid", () => {
    const errors: ContentErrorInfo[] = [];
    const editor = editorWith(
      {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "paragraph", content: [{ type: "text", text: "bad" }] }],
          },
        ],
      },
      {
        onContentError: (info) => {
          errors.push(info);
        },
      },
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]?.error).toBeInstanceOf(Error);
    expect(errors[0]?.json.type).toBe("doc");
    expect(typeof errors[0]?.disableCollaboration).toBe("function");
    editor.destroy();
  });

  it("stamps schemaVersion on a document that never had one", () => {
    const editor = editorWith({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "plain" }] }],
    });
    expect(editor.getJSON().attrs?.schemaVersion).toBe(BLOCKCN_SCHEMA_VERSION);
    editor.destroy();
  });
});
