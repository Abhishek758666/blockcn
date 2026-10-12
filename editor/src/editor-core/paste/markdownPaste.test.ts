import { Slice } from "@tiptap/pm/model";
import type { Editor, JSONContent } from "@tiptap/core";
import { describe, expect, it, vi } from "vitest";
import {
  classifyMarkdownPaste,
  convertMarkdownPaste,
  dismissMarkdownPaste,
  getMarkdownPastePrompt,
  looksLikeCode,
  looksLikeMarkdown,
  type MarkdownPasteClass,
} from "@/editor-core/paste/markdownPaste";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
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
    // Round 5: two kinds are ambiguous. Three kinds, a fence, or a table auto-convert.
    expect(classifyMarkdownPaste("# Title\n\nHello **world**")).toBe("ambiguous");
    expect(looksLikeMarkdown("# Title\n\nHello **world**")).toBe(false);
    expect(classifyMarkdownPaste("- one\n- two")).toBe("ambiguous");
    expect(looksLikeMarkdown("- one\n- two")).toBe(false);
    expect(looksLikeMarkdown("# Title\n\nHello **world**\n\n- item")).toBe(true);
    expect(looksLikeMarkdown("hello world")).toBe(false);
    expect(looksLikeMarkdown("a * b")).toBe(false);
  });
});

describe("markdown paste", () => {
  it("parses a markdown paste into blocks", () => {
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    expect(paste(editor, "# Title\n\nHello **there**\n\n- item")).toBe(true);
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
  it("one or two kinds aren't Markdown; a fence, a table, or three kinds is", () => {
    expect(looksLikeMarkdown("# Title\n\nHello")).toBe(false);
    expect(looksLikeMarkdown("- item")).toBe(false);
    expect(looksLikeMarkdown("> quoted")).toBe(false);
    expect(looksLikeMarkdown("```\ncode\n```")).toBe(true);
    // A GFM delimiter needs three dashes. A single dash is not a table.
    expect(looksLikeMarkdown("| a | b |\n| - | - |\n| 1 | 2 |")).toBe(false);
    expect(looksLikeMarkdown("| a | b |\n| --- | --- |\n| 1 | 2 |")).toBe(true);
    expect(looksLikeMarkdown("see [docs](https://x.test)")).toBe(false);
    expect(classifyMarkdownPaste("# Title\n\n> a quote")).toBe("ambiguous");
    expect(looksLikeMarkdown("# Title\n\n> a quote\n\n- item")).toBe(true);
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
    editor.commands.focus("end");
    // Handled as an ambiguous paste: the text is inserted, not turned into a list.
    expect(paste(editor, "- item")).toBe(true);
    expect(blockTypes(editor)).not.toContain("bulletList");
    expect(editor.getText()).toContain("- item");
    expect(getMarkdownPastePrompt(editor)?.text).toBe("- item");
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
  it("needs three distinct Markdown kinds; one kind repeated is not enough", () => {
    expect(classifyMarkdownPaste("see [docs](https://x.test)")).toBe("ambiguous");
    expect(looksLikeMarkdown("see [docs](https://x.test)")).toBe(false);
    expect(classifyMarkdownPaste("[a](https://a.test) and [b](https://b.test)")).toBe("ambiguous");
    expect(classifyMarkdownPaste("# Title\n\nsee [docs](https://x.test)")).toBe("ambiguous");
    expect(classifyMarkdownPaste("- one\n- two")).toBe("ambiguous");
    expect(looksLikeMarkdown("**bold** only")).toBe(false);
    expect(looksLikeMarkdown("# Title\n\n**bold**\n\n- item")).toBe(true);
    // A fence or a table can't happen by accident: enough on their own.
    expect(looksLikeMarkdown("```\ncode\n```")).toBe(true);
    expect(looksLikeMarkdown("| a | b |\n| --- | --- |\n| 1 | 2 |")).toBe(true);
  });

  it("array calls aren't links", () => {
    expect(looksLikeMarkdown("handlers[name](event)\nitems[0](x)")).toBe(false);
    expect(looksLikeMarkdown("const run = fns[key](a);\n# not a heading")).toBe(false);
    expect(looksLikeMarkdown("call(handlers)[0](x) and list[i](y)")).toBe(false);
  });

  it("YAML config stays plain, and a `- key:` line inside a list still counts as an item", () => {
    const yaml = "steps:\n  - name: build\n    run: make\n  - name: test\n    run: make test\n";
    expect(classifyMarkdownPaste(yaml)).toBe("plain");
    expect(looksLikeMarkdown(yaml)).toBe(false);
    expect(looksLikeMarkdown("- uses: actions/checkout@v4\n- uses: actions/setup-node@v4")).toBe(false);
    // Not dropped as YAML: one list kind, so the paste asks instead of converting.
    expect(classifyMarkdownPaste("- Note: one thing\n- Other: thing")).toBe("ambiguous");
    expect(classifyMarkdownPaste("Groceries:\n- note: remember milk\n- eggs")).toBe("ambiguous");
  });

  it("dunders aren't bold", () => {
    expect(looksLikeMarkdown("__init__ and __main__\n# Setup")).toBe(false);
    expect(looksLikeMarkdown("class A:\n    def __init__(self):\n        self.__dict__ = {}")).toBe(false);
    // `__word__` is read as a dunder, never bold. `**word**` is emphasis, but
    // a heading plus emphasis is only two kinds, so it asks rather than converts.
    expect(classifyMarkdownPaste("# Setup\n\nThis is __really__ important")).toBe("ambiguous");
    expect(classifyMarkdownPaste("# Setup\n\nThis is **really** important")).toBe("ambiguous");
    expect(looksLikeMarkdown("# Setup\n\nThis is **really** important\n\n- item")).toBe(true);
  });

  it("repeated headings ask instead of converting, and comment lines in code stay plain", () => {
    const outline = "# Plan\n\nWhat we want.\n\n## Goals\n\nShip it.\n\n## Risks\n\nTime.";
    expect(classifyMarkdownPaste(outline)).toBe("ambiguous");
    expect(looksLikeMarkdown(outline)).toBe(false);
    expect(looksLikeMarkdown(PYTHON)).toBe(false);
    expect(looksLikeMarkdown("# step one\nimport os\n# step two\nos.exit(1)\nx = 2")).toBe(false);

    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    expect(paste(editor, outline)).toBe(true);
    expect(blockTypes(editor)?.filter((type) => type === "heading")).toHaveLength(0);
    expect(convertMarkdownPaste(editor)).toBe(true);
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

const COMMENTED_SHELL = "# install deps\nnpm install\n# start the dev server\nnpm run dev";
const COMMENTED_PYTHON = "# Load the config\nimport json\n\ndef load(path):\n    # read it\n    return json.load(open(path))\n";
const DOCKERFILE = "# syntax=docker/dockerfile:1\nFROM node:20\n# install deps\nRUN npm install\n";
const YAML_CONFIG = "name: app\non:\n  push:\n    branches:\n      - main\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - name: build\n        run: make\n";
const ENV_FILE = "# database\nDATABASE_URL=postgres://localhost/db\n# port\nPORT=3000\n";
const README_EXCERPT = "# Project\n\nInstall dependencies, then start it.\n\n- clone the repo\n- run the app\n\nSee [docs](https://example.com/docs) for the **details**.\n";
const GFM_TABLE = "| a | b |\n| --- | --- |\n| 1 | 2 |\n";
const FENCED = "```\nnpm install\n```\n";
const GROCERIES = "Groceries:\n- note: remember milk\n- eggs";
const INLINE_LINK = "see[docs](url)";
const THREE_KINDS = "# Title\n\n> a quote\n\n- item\n";

const CLASSIFIER_CASES: { name: string; text: string; expected: MarkdownPasteClass }[] = [
  ["commented shell", COMMENTED_SHELL, "plain"],
  ["commented Python", COMMENTED_PYTHON, "plain"],
  ["Dockerfile", DOCKERFILE, "plain"],
  ["YAML config", YAML_CONFIG, "plain"],
  [".env", ENV_FILE, "plain"],
  ["single heading", "# Title", "ambiguous"],
  ["single list item", "- item", "ambiguous"],
  ["README excerpt", README_EXCERPT, "markdown"],
  ["GFM table", GFM_TABLE, "markdown"],
  ["fenced code block", FENCED, "markdown"],
  ["Groceries list", GROCERIES, "ambiguous"],
  ["inline link without a space", INLINE_LINK, "ambiguous"],
  ["yaml-shaped list items", "- name: build\n- name: test", "ambiguous"],
  ["two headings only", "# Plan\n\n## Goals", "ambiguous"],
  ["three distinct kinds", THREE_KINDS, "markdown"],
].flatMap(([name, text, expected]) => {
  const row = { name: name as string, text: text as string, expected: expected as MarkdownPasteClass };
  return [row, { name: `${row.name} (CRLF)`, text: row.text.replace(/\n/g, "\r\n"), expected: row.expected }];
});

describe("R5: markdown paste classifier", () => {
  it.each(CLASSIFIER_CASES)("$name → $expected", ({ text, expected }) => {
    expect(classifyMarkdownPaste(text)).toBe(expected);
  });

  it("auto-converts only a strong match, and offers the rest as a prompt", () => {
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    expect(paste(editor, README_EXCERPT)).toBe(true);
    expect(blockTypes(editor)).toEqual(expect.arrayContaining(["heading", "bulletList"]));
    expect(getMarkdownPastePrompt(editor)).toBeNull();

    const ambiguous = createEditor(doc(p()));
    ambiguous.commands.focus("end");
    expect(paste(ambiguous, GROCERIES)).toBe(true);
    expect(blockTypes(ambiguous)).not.toContain("bulletList");
    expect(ambiguous.getText()).toContain("remember milk");
    const prompt = getMarkdownPastePrompt(ambiguous);
    expect(prompt?.text).toBe(GROCERIES);
    expect(ambiguous.state.doc.textBetween(prompt!.from, prompt!.to, "\n")).toContain("remember milk");

    const changes: unknown[] = [];
    ambiguous.on("transaction", ({ transaction }) => {
      if (transaction.docChanged) changes.push(transaction);
    });
    expect(convertMarkdownPaste(ambiguous)).toBe(true);
    expect(changes).toHaveLength(1);
    expect(blockTypes(ambiguous)).toContain("bulletList");
    expect(getMarkdownPastePrompt(ambiguous)).toBeNull();
    ambiguous.commands.undo();
    expect(blockTypes(ambiguous)).not.toContain("bulletList");
    expect(ambiguous.getText()).toContain("remember milk");
    expect(ambiguous.getText()).toContain("eggs");

    editor.destroy();
    ambiguous.destroy();
  });

  it("closes the prompt on the next edit, on dismiss, and after 8 seconds", () => {
    vi.useFakeTimers();
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    paste(editor, GROCERIES);
    expect(getMarkdownPastePrompt(editor)).not.toBeNull();
    dismissMarkdownPaste(editor);
    expect(getMarkdownPastePrompt(editor)).toBeNull();
    expect(editor.getText()).toContain("eggs");

    paste(editor, "- item");
    editor.commands.insertContent("x");
    expect(getMarkdownPastePrompt(editor)).toBeNull();

    paste(editor, "# Title");
    vi.advanceTimersByTime(7999);
    expect(getMarkdownPastePrompt(editor)).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(getMarkdownPastePrompt(editor)).toBeNull();
    vi.useRealTimers();
    editor.destroy();
  });

  it("prompt never auto-converts, and off neither converts nor asks", () => {
    const prompt = createEditor(doc(p()), createEditorExtensions({ markdownPaste: "prompt" }));
    prompt.commands.focus("end");
    expect(paste(prompt, FENCED)).toBe(true);
    expect(blockTypes(prompt)).not.toContain("codeBlock");
    expect(getMarkdownPastePrompt(prompt)?.text.replace(/\r\n/g, "\n")).toBe(FENCED);
    prompt.destroy();

    const off = createEditor(doc(p()), createEditorExtensions({ markdownPaste: "off" }));
    off.commands.focus("end");
    expect(paste(off, README_EXCERPT)).toBe(false);
    expect(getMarkdownPastePrompt(off)).toBeNull();
    expect(blockTypes(off)).not.toContain("heading");
    off.destroy();
  });
});
