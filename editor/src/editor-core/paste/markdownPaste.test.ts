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
    // R10: a single link is one signal; see the R10 tests.
    expect(looksLikeMarkdown("see [docs](https://x.test)")).toBe(false);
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

describe("R10: Markdown detection and paste order", () => {
  it("needs two Markdown signals: one link, heading, quote or item alone isn't enough", () => {
    expect(looksLikeMarkdown("see [docs](https://x.test)")).toBe(false);
    expect(looksLikeMarkdown("[a](https://a.test) and [b](https://b.test)")).toBe(true);
    expect(looksLikeMarkdown("# Title\n\nsee [docs](https://x.test)")).toBe(true);
    expect(looksLikeMarkdown("- one\n- two")).toBe(true);
    expect(looksLikeMarkdown("**bold** only")).toBe(false);
    // A fence or a table can't happen by accident: enough on their own.
    expect(looksLikeMarkdown("```\ncode\n```")).toBe(true);
    expect(looksLikeMarkdown("| a | b |\n| - | - |\n| 1 | 2 |")).toBe(true);
  });

  it("array calls aren't links", () => {
    expect(looksLikeMarkdown("handlers[name](event)\nitems[0](x)")).toBe(false);
    expect(looksLikeMarkdown("const run = fns[key](a);\n# not a heading")).toBe(false);
    expect(looksLikeMarkdown("call(handlers)[0](x) and list[i](y)")).toBe(false);
  });

  it("YAML `- key:` lists aren't Markdown lists", () => {
    const yaml = "steps:\n  - name: build\n    run: make\n  - name: test\n    run: make test\n";
    expect(looksLikeMarkdown(yaml)).toBe(false);
    expect(looksLikeMarkdown("- uses: actions/checkout@v4\n- uses: actions/setup-node@v4")).toBe(false);
    // Ordinary items with a colon later on are still a list.
    expect(looksLikeMarkdown("- Note: one thing\n- Other: thing")).toBe(true);
  });

  it("dunders aren't bold", () => {
    expect(looksLikeMarkdown("__init__ and __main__\n# Setup")).toBe(false);
    expect(looksLikeMarkdown("class A:\n    def __init__(self):\n        self.__dict__ = {}")).toBe(false);
    // `__word__` is read as a dunder, never bold; `**word**` still is.
    expect(looksLikeMarkdown("# Setup\n\nThis is __really__ important")).toBe(false);
    expect(looksLikeMarkdown("# Setup\n\nThis is **really** important")).toBe(true);
  });

  it("a heading-only document converts, but comment lines in code don't count as headings", () => {
    const outline = "# Plan\n\nWhat we want.\n\n## Goals\n\nShip it.\n\n## Risks\n\nTime.";
    expect(looksLikeMarkdown(outline)).toBe(true);
    expect(looksLikeMarkdown(PYTHON)).toBe(false);
    expect(looksLikeMarkdown("# step one\nimport os\n# step two\nos.exit(1)\nx = 2")).toBe(false);

    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    expect(paste(editor, outline)).toBe(true);
    expect(blockTypes(editor)?.filter((type) => type === "heading")).toHaveLength(3);
    editor.destroy();
  });

  it("rich HTML wins over the code check", () => {
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    const code = "const a = 1;\nconst b = 2;\nexport { a, b };";
    expect(paste(editor, code, "<p>See <a href=\"https://x.test\">this</a>:</p><pre><code>const a = 1;</code></pre>")).toBe(false);
    // Plain text, or HTML that is only styled spans (a terminal, VS Code), still becomes a code block.
    expect(paste(editor, code, "<div><span style=\"color:red\">const</span> a = 1;</div>")).toBe(true);
    expect(blockTypes(editor)).toContain("codeBlock");
    editor.destroy();
  });

  it("array calls, YAML and dunders paste as code or plain text, never as Markdown", () => {
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    expect(paste(editor, "const out = handlers[name](event);\nreturn items[0](x);")).toBe(true);
    expect(blockTypes(editor)).toContain("codeBlock");
    expect(paste(editor, "- name: build\n  run: make\n- name: test\n  run: make test")).toBe(false);
    expect(paste(editor, "__init__ runs before __main__")).toBe(false);
    expect(blockTypes(editor)).not.toContain("bulletList");
    editor.destroy();
  });
});
