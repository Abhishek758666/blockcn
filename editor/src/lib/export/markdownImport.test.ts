import { Editor, type JSONContent } from "@tiptap/core";
import { Slice } from "@tiptap/pm/model";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { mediaExtensions } from "@/components/editor/mediaExtensions";
import { tableExtensions } from "@/components/editor/tableExtensions";
import { loadMarkdownManager } from "@/editor-core/markdown/manager";
import { importMarkdown } from "./import";
import { previewImport } from "./importPreview";

// Markdown puts images inside a line of text (README badges, `text ![a](x) text`), but images are
// blocks here, so setContent threw "Invalid JSON content" and the whole import failed.
let editor: Editor;
const mount = () => new Editor({ extensions: [...createEditorExtensions(), ...mediaExtensions, ...tableExtensions], content: "<p></p>" });
const types = (json: JSONContent | undefined) => (json?.content ?? []).map((node) => node.type);

beforeAll(async () => {
  await loadMarkdownManager();
});
afterEach(() => editor?.destroy());

describe("Markdown import fits the schema", () => {
  it("an image in the middle of a sentence splits the paragraph instead of failing", () => {
    editor = mount();
    importMarkdown(editor, "Text before ![alt](https://x.dev/a.png) text after.\n");
    expect(types(editor.getJSON())).toEqual(["paragraph", "image", "paragraph"]);
    expect(editor.getText()).toContain("Text before");
    expect(editor.getText()).toContain("text after.");
  });

  it("a README badge line keeps every image, and the heading after it", () => {
    editor = mount();
    importMarkdown(
      editor,
      "[![CI](https://x.dev/ci.svg)](https://x.dev/ci) [![npm](https://x.dev/npm.svg)](https://x.dev/npm)\n\n# Project\n\nIntro.\n",
    );
    const json = editor.getJSON();
    expect(types(json)).toEqual(["image", "image", "heading", "paragraph"]);
    expect(json.content?.[0]?.attrs?.src).toBe("https://x.dev/ci.svg");
  });

  it("images in a list item and in a table cell import", () => {
    editor = mount();
    importMarkdown(editor, "- item ![a](https://x.dev/a.png)\n\n| a | b |\n| - | - |\n| ![x](https://x.dev/b.png) | 2 |\n");
    const json = JSON.stringify(editor.getJSON());
    expect(json).toContain("https://x.dev/a.png");
    expect(json).toContain("https://x.dev/b.png");
    // The trailing-node plugin adds an empty paragraph after a final table.
    expect(types(editor.getJSON()).slice(0, 2)).toEqual(["bulletList", "table"]);
  });

  it("fills a list item's leading paragraph before an image or blockquote", () => {
    editor = mount();
    importMarkdown(
      editor,
      [
        "- ![a](https://x.dev/a.png) text",
        "- ![b](https://x.dev/b.png)",
        "1. ![c](https://x.dev/c.png) one",
        "- [ ] ![d](https://x.dev/d.png) task",
        "- > quote",
      ].join("\n"),
    );
    const json = JSON.stringify(editor.getJSON());
    expect(json).toContain("https://x.dev/a.png");
    expect(json).toContain("https://x.dev/b.png");
    expect(json).toContain("https://x.dev/c.png");
    expect(json).toContain("https://x.dev/d.png");
    expect(json).toContain('"blockquote"');
  });

  it("a heading that opens a list item, and an empty file, import", () => {
    editor = mount();
    importMarkdown(editor, "- # Title\n");
    expect(editor.getText().trim()).toBe("Title");
    importMarkdown(editor, "   \n\n");
    expect(types(editor.getJSON())).toEqual(["paragraph"]);
  });

  it("the import preview accepts the same file", async () => {
    editor = mount();
    const report = await previewImport(editor, { kind: "markdown", text: "Hi ![a](https://x.dev/a.png) there\n" });
    expect(report.blocks).toBe(3);
  });

  it("pasting Markdown with an inline image converts instead of failing", () => {
    editor = mount();
    editor.commands.focus("end");
    const plain = "# Notes\n\nSee ![diagram](https://x.dev/d.png) below.\n\n- one\n- two";
    const data = { files: [], types: ["text/plain"], getData: (type: string) => (type === "text/plain" ? plain : "") } as unknown as DataTransfer;
    editor.view.someProp("handlePaste", (handler) => handler(editor.view, { clipboardData: data } as ClipboardEvent, Slice.empty));
    expect(types(editor.getJSON())).toEqual(expect.arrayContaining(["heading", "image", "bulletList"]));
  });
});
