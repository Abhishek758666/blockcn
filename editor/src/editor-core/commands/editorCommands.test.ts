import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { mathExtensions } from "@/components/editor/addons/math";
import { createMentionExtensions, defaultFetchMentions } from "@/components/editor/addons/mentions";
import { tocExtensions } from "@/components/editor/addons/toc";
import { getTopLevelBlockAt, turnBlockInto } from "@/editor-core/commands/blockCommands";
import { insertParagraphAndOpenSlash } from "@/editor-core/commands/editorCommands";
import { serializeHtmlBody, serializeMarkdown } from "@/lib/export/serialize";
import { createEditor, doc, fullSchemaExtensions, h, p, text } from "@/test/editor";

let editor: Editor;

afterEach(() => {
  editor?.destroy();
});

const addonExtensions = [
  ...fullSchemaExtensions,
  ...columnsExtensions,
  ...mathExtensions,
  ...createMentionExtensions(),
  ...tocExtensions,
];

function setup(content: JSONContent, extensions = fullSchemaExtensions) {
  editor = createEditor(content, extensions);
  return editor;
}

function blockTexts() {
  return editor.getJSON().content?.map((node) => editor.schema.nodeFromJSON(node).textContent);
}

describe("marks and link shortcuts", () => {
  it("toggles underline with Mod-U", () => {
    setup(doc(p(text("hello"))));
    editor.commands.setTextSelection({ from: 1, to: 6 });
    expect(editor.commands.keyboardShortcut("Mod-u")).toBe(true);
    expect(editor.isActive("underline")).toBe(true);
  });

  it("toggles subscript and superscript", () => {
    setup(doc(p(text("hello"))));
    editor.commands.setTextSelection({ from: 1, to: 6 });
    expect(editor.commands.toggleSubscript()).toBe(true);
    expect(editor.isActive("subscript")).toBe(true);
    expect(editor.commands.toggleSuperscript()).toBe(true);
    expect(editor.isActive("superscript")).toBe(true);
  });

  it("clears every mark", () => {
    setup(doc(p(text("hello"))));
    editor.commands.setTextSelection({ from: 1, to: 6 });
    editor.commands.toggleBold();
    editor.commands.toggleUnderline();
    expect(editor.commands.unsetAllMarks()).toBe(true);
    expect(editor.isActive("bold")).toBe(false);
    expect(editor.isActive("underline")).toBe(false);
  });

  it("Mod-K asks the link popover to open", () => {
    setup(doc(p(text("hello"))));
    const before = editor.storage.editorCommands.linkPopover;
    expect(editor.commands.keyboardShortcut("Mod-k")).toBe(true);
    expect(editor.storage.editorCommands.linkPopover).toBe(before + 1);
  });

  it("Mod-Shift-K removes the link", () => {
    setup(doc(p(text("hello"))));
    editor.commands.setTextSelection({ from: 1, to: 6 });
    editor.commands.setLink({ href: "https://example.com" });
    expect(editor.isActive("link")).toBe(true);
    expect(editor.commands.keyboardShortcut("Mod-Shift-k")).toBe(true);
    expect(editor.isActive("link")).toBe(false);
  });
});

describe("block keyboard commands", () => {
  it("moves the current block down and up", () => {
    setup(doc(p(text("one")), p(text("two"))));
    editor.commands.setTextSelection(2);
    expect(editor.commands.moveBlockDown()).toBe(true);
    expect(blockTexts()).toEqual(["two", "one"]);
    expect(editor.commands.keyboardShortcut("Mod-Shift-ArrowUp")).toBe(true);
    expect(blockTexts()).toEqual(["one", "two"]);
  });

  it("does not move the first block up or the last block down", () => {
    setup(doc(p(text("one")), p(text("two"))));
    editor.commands.setTextSelection(2);
    expect(editor.commands.moveBlockUp()).toBe(false);
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    expect(editor.commands.moveBlockDown()).toBe(false);
  });

  it("duplicates the current block with Mod-D", () => {
    setup(doc(p(text("one")), p(text("two"))));
    editor.commands.setTextSelection(2);
    expect(editor.commands.keyboardShortcut("Mod-d")).toBe(true);
    expect(blockTexts()).toEqual(["one", "one", "two"]);
  });

  it("Mod-/ asks the block menu to open", () => {
    setup(doc(p(text("one"))));
    const before = editor.storage.editorCommands.blockMenuRequest;
    expect(editor.commands.keyboardShortcut("Mod-/")).toBe(true);
    expect(editor.storage.editorCommands.blockMenuRequest).toBe(before + 1);
  });

  it("inserts a paragraph containing / so the slash menu can open", () => {
    setup(doc(p(text("one"))));
    const block = getTopLevelBlockAt(editor.view, 1)!;
    insertParagraphAndOpenSlash(editor, block);
    expect(editor.schema.nodeFromJSON(editor.getJSON().content![1]!).textContent).toBe("/");
  });
});

describe("callout, toggle and code", () => {
  it("inserts a callout and can turn a paragraph into one", () => {
    setup(doc(p(text("note"))));
    turnBlockInto(editor, getTopLevelBlockAt(editor.view, 1)!, "callout");
    const callout = editor.getJSON().content?.[0];
    expect(callout?.type).toBe("callout");
    expect(callout?.attrs?.emoji).toBe("💡");
    expect(editor.schema.nodeFromJSON(callout!).textContent).toBe("note");
    expect(editor.commands.insertCallout()).toBe(true);
    expect(editor.getJSON().content?.some((node) => node.type === "callout")).toBe(true);
  });

  it("persists whether a toggle is open", () => {
    setup(doc({
      type: "toggle",
      attrs: { open: true },
      content: [p(text("summary")), p(text("body"))],
    }));
    editor.commands.setTextSelection(2);
    expect(editor.commands.setToggleOpen(false)).toBe(true);
    expect(editor.getJSON().content?.[0]?.attrs?.open).toBe(false);
    const html = serializeHtmlBody(editor.getJSON(), [], editor.schema);
    expect(html.startsWith("<details")).toBe(true);
    expect(html.includes(" open")).toBe(false);
  });

  it("sets the code block language", () => {
    setup(doc({ type: "codeBlock", attrs: { language: "typescript" }, content: [text("const a = 1")] }));
    editor.commands.setTextSelection(2);
    expect(editor.commands.setCodeBlockLanguage("python")).toBe(true);
    expect(editor.getJSON().content?.[0]?.attrs?.language).toBe("python");
    expect(serializeHtmlBody(editor.getJSON(), [], editor.schema)).toContain('data-language="python"');
  });
});

describe("addon commands", () => {
  it("inserts two columns", () => {
    setup(doc(p(text("one"))), addonExtensions);
    expect(editor.commands.insertColumns(2)).toBe(true);
    const columns = editor.getJSON().content?.find((node) => node.type === "columns");
    expect(columns?.content?.map((column) => column.type)).toEqual(["column", "column"]);
  });

  it("inserts inline and block math", () => {
    setup(doc(p(text("one"))), addonExtensions);
    expect(editor.commands.insertInlineMath({ latex: "x" })).toBe(true);
    expect(editor.commands.insertBlockMath({ latex: "E=mc^2" })).toBe(true);
    const json = JSON.stringify(editor.getJSON());
    expect(json).toContain("inlineMath");
    expect(json).toContain("blockMath");
    expect(serializeMarkdown(editor.getJSON(), [], editor)).toContain("E=mc^2");
  });

  it("inserts a mention from fetchMentions and an emoji character", () => {
    expect(defaultFetchMentions("ada").map((item) => item.id)).toEqual(["ada"]);
    setup(doc(p(text("one"))), addonExtensions);
    expect(editor.commands.insertMention({ id: "ada", label: "Ada Lovelace" })).toBe(true);
    expect(editor.commands.insertEmoji("💡")).toBe(true);
    const json = JSON.stringify(editor.getJSON());
    expect(json).toContain("Ada Lovelace");
    expect(json).toContain("💡");
    expect(serializeMarkdown(editor.getJSON(), [], editor)).toContain("@Ada Lovelace");
  });

  it("inserts a table of contents that lists headings", () => {
    setup(doc(h(1, "Overview"), p(text("body"))), addonExtensions);
    expect(editor.commands.insertToc()).toBe(true);
    const html = serializeHtmlBody(editor.getJSON(), [], editor.schema);
    expect(html).toContain("Overview");
    expect(html).toContain("Contents");
    expect(serializeMarkdown(editor.getJSON(), [], editor)).toContain("- Overview");
  });
});
