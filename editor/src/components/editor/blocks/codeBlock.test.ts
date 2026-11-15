import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { serializeHtmlBody, serializeMarkdown } from "@/lib/export/serialize";
import { createEditor, doc, text } from "@/test/editor";
import { parseHighlightLines } from "./codeAttrs";

let editor: Editor;

afterEach(() => {
  editor?.destroy();
});

function code(): JSONContent {
  return (editor.getJSON() as JSONContent).content?.find((node) => node.type === "codeBlock") ?? {};
}

function press(key: string, shift = false) {
  const event = new KeyboardEvent("keydown", { key, shiftKey: shift });
  editor.view.someProp("handleKeyDown", (handler) => handler(editor.view, event));
}

describe("code block upgrades", () => {
  it("parses a highlight spec", () => {
    expect([...parseHighlightLines("2, 4-6", 6)]).toEqual([2, 4, 5, 6]);
    expect([...parseHighlightLines("9, 0, no", 4)]).toEqual([]);
  });

  it("stores filename, line numbers, wrapping, and highlighted lines", () => {
    editor = createEditor(doc({ type: "codeBlock", attrs: { language: "ts" }, content: [text("const a = 1")] }));
    editor.commands.updateAttributes("codeBlock", {
      filename: "app.ts",
      lineNumbers: true,
      wordWrap: true,
      highlightLines: "1",
    });
    expect(code().attrs).toMatchObject({
      language: "ts",
      filename: "app.ts",
      lineNumbers: true,
      wordWrap: true,
      highlightLines: "1",
    });
  });

  it("exports the filename and highlighted lines", () => {
    const node = {
      type: "codeBlock",
      attrs: { language: "ts", filename: "x.ts", highlightLines: "2,4-6", lineNumbers: true },
      content: [text("one\ntwo")],
    };
    const json = doc(node);
    editor = createEditor(json);
    expect(serializeMarkdown(editor.getJSON(), [], editor)).toBe('```ts title="x.ts" {2,4-6}\none\ntwo\n```\n');
    const html = serializeHtmlBody(editor.getJSON());
    expect(html).toContain('data-language="ts"');
    expect(html).toContain('data-filename="x.ts"');
    expect(html).toContain('data-highlight="2,4-6"');
    expect(html).toContain('data-line-numbers="true"');
  });

  it("indents with Tab and leaves the block after Escape", () => {
    editor = createEditor(doc({ type: "codeBlock", content: [text("alpha")] }));
    editor.commands.setTextSelection(1);
    press("Tab");
    expect(code().content?.[0]?.text).toBe("  alpha");
    press("Tab", true);
    expect(code().content?.[0]?.text).toBe("alpha");
    press("Escape");
    press("Tab");
    expect(code().content?.[0]?.text).toBe("alpha");
  });
});

// Audit 2026-11-15 (FIX_PROGRESS "Round 7 audit", B3–B4).
describe("audit 2026-11-15: code block indent", () => {
  it("B3 Shift-Tab on a whitespace-only selection does not throw", () => {
    editor = createEditor(doc({ type: "codeBlock", content: [text("  x")] }));
    editor.commands.setTextSelection({ from: 1, to: 3 });
    expect(() => press("Tab", true)).not.toThrow();
    expect(code().content?.[0]?.text).toBe("x");
  });

  it("B4 Tab with a partial multi-line selection indents from line starts", () => {
    editor = createEditor(doc({ type: "codeBlock", content: [text("abc\ndef")] }));
    editor.commands.setTextSelection({ from: 2, to: 6 });
    press("Tab");
    expect(code().content?.[0]?.text).toBe("  abc\n  def");
  });
});
