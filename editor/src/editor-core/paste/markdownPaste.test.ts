import { Slice } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { looksLikeMarkdown } from "@/editor-core/paste/markdownPaste";
import { createEditor, doc, p, text } from "@/test/editor";

function paste(editor: Editor, plain: string, html = "") {
  const data = {
    files: [],
    getData: (type: string) => (type === "text/html" ? html : type === "text/plain" ? plain : ""),
  } as unknown as DataTransfer;
  return (
    editor.view.someProp("handlePaste", (handler) =>
      handler(editor.view, { clipboardData: data } as ClipboardEvent, Slice.empty),
    ) ?? false
  );
}

describe("looksLikeMarkdown", () => {
  it("recognises block markdown and leaves prose alone", () => {
    expect(looksLikeMarkdown("# Title\n\nHello")).toBe(true);
    expect(looksLikeMarkdown("- one\n- two")).toBe(true);
    expect(looksLikeMarkdown("hello world")).toBe(false);
    expect(looksLikeMarkdown("a * b")).toBe(false);
  });
});

describe("markdown paste", () => {
  it("parses a markdown paste into blocks", () => {
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    expect(paste(editor, "# Title\n\nHello **there**")).toBe(true);
    const types = editor.getJSON().content?.map((node) => node.type);
    expect(types).toContain("heading");
    expect(editor.getText()).toContain("Hello");
    expect(editor.getText()).toContain("there");
    editor.destroy();
  });

  it("leaves rich HTML pastes and plain prose to the default handler", () => {
    const editor = createEditor(doc(p(text("stay"))));
    expect(paste(editor, "hello world")).toBe(false);
    expect(paste(editor, "# Title", "<h1>Title</h1>")).toBe(false);
    expect(editor.getText()).toContain("stay");
    editor.destroy();
  });
});