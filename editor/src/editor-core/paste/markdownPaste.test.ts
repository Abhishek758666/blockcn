import { Slice } from "@tiptap/pm/model";
import type { Editor, JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { looksLikeCode, looksLikeMarkdown } from "@/editor-core/paste/markdownPaste";
import { createEditor, doc, p, text } from "@/test/editor";

function paste(editor: Editor, plain: string, html = "", extra: Record<string, string> = {}) {
  const data = {
    files: [],
    types: ["text/plain", ...(html ? ["text/html"] : []), ...Object.keys(extra)],
    getData: (type: string) => (type === "text/html" ? html : type === "text/plain" ? plain : (extra[type] ?? "")),
  } as unknown as DataTransfer;
  return (
    editor.view.someProp("handlePaste", (handler) =>
      handler(editor.view, { clipboardData: data } as ClipboardEvent, Slice.empty),
    ) ?? false
  );
}

describe("looksLikeMarkdown", () => {
  it("recognises block markdown and leaves prose alone", () => {
    expect(looksLikeMarkdown("# Title\n\nHello **world**")).toBe(true);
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

const PYTHON = `# Load the config
import json

def load(path):
    # read it
    with open(path) as f:
        return json.load(f)
`;

const SHELL = `#!/usr/bin/env bash
# deploy script
set -euo pipefail
for f in *.txt; do
  echo "$f"
done
`;

const MARKDOWN = `# Release notes

Some **bold** text and a [link](https://x.test).

- one
- two
`;

const blockTypes = (editor: Editor) => (editor.getJSON() as JSONContent).content?.map((node) => node.type);

describe("B4: code vs Markdown", () => {
  it("one weak signal isn't Markdown; two signals or one strong one is", () => {
    expect(looksLikeMarkdown("# Title\n\nHello")).toBe(false);
    expect(looksLikeMarkdown("- item")).toBe(false);
    expect(looksLikeMarkdown("> quoted")).toBe(false);
    expect(looksLikeMarkdown("```\ncode\n```")).toBe(true);
    expect(looksLikeMarkdown("| a | b |\n| - | - |\n| 1 | 2 |")).toBe(true);
    expect(looksLikeMarkdown("see [docs](https://x.test)")).toBe(true);
    expect(looksLikeMarkdown("# Title\n\n> a quote")).toBe(true);
    expect(looksLikeMarkdown(MARKDOWN)).toBe(true);
  });

  it("recognises source code", () => {
    expect(looksLikeCode(PYTHON)).toBe(true);
    expect(looksLikeCode(SHELL)).toBe(true);
    expect(looksLikeCode(MARKDOWN)).toBe(false);
    expect(looksLikeCode("Just a sentence.\nAnd another one.")).toBe(false);
  });

  it("a Python file with # comments becomes a code block, not headings", () => {
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    expect(paste(editor, PYTHON)).toBe(true);
    expect(blockTypes(editor)).not.toContain("heading");
    const code = (editor.getJSON() as JSONContent).content?.find((node) => node.type === "codeBlock");
    expect(code?.content?.[0]?.text).toBe(PYTHON.replace(/\n$/, ""));
    editor.destroy();
  });

  it("a shell script becomes a code block", () => {
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    expect(paste(editor, SHELL)).toBe(true);
    expect(blockTypes(editor)).toContain("codeBlock");
    expect(blockTypes(editor)).not.toContain("heading");
    editor.destroy();
  });

  it("text copied from VS Code is code, with its language", () => {
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    const vscode = JSON.stringify({ version: 1, isFromEmptySelection: false, mode: "typescript" });
    expect(paste(editor, "# not a heading\nconst a = 1;", "", { "vscode-editor-data": vscode })).toBe(true);
    const code = editor.getJSON().content?.find((node) => node.type === "codeBlock");
    expect(code?.attrs?.language).toBe("typescript");
    // A single word or line from VS Code pastes as plain text.
    expect(paste(editor, "useEffect", "", { "vscode-editor-data": vscode })).toBe(false);
    editor.destroy();
  });

  it("real Markdown still converts", () => {
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    expect(paste(editor, MARKDOWN)).toBe(true);
    expect(blockTypes(editor)).toEqual(expect.arrayContaining(["heading", "bulletList"]));
    editor.destroy();
  });

  it("a single '- item' line stays plain text", () => {
    const editor = createEditor(doc(p()));
    expect(paste(editor, "- item")).toBe(false);
    editor.destroy();
  });

  it("Mod-Shift-V pastes plain text, skipping conversion", () => {
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    editor.view.someProp("handleKeyDown", (handler) =>
      handler(editor.view, new KeyboardEvent("keydown", { key: "V", shiftKey: true, ctrlKey: true, metaKey: true })),
    );
    expect(paste(editor, MARKDOWN)).toBe(false);
    // Only that one paste: the next plain paste converts again.
    expect(paste(editor, MARKDOWN)).toBe(true);
    editor.destroy();
  });
});
