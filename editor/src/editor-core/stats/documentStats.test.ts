import type { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { createEditor, doc, p, text } from "@/test/editor";
import { documentStatsKey } from "./documentStatsExtension";

function stats(editor: Editor) {
  const value = documentStatsKey.getState(editor.state);
  if (!value) throw new Error("document stats are not installed");
  return value;
}

function open(content: Parameters<typeof createEditor>[0], extensions = createEditorExtensions()) {
  return createEditor(content, extensions);
}

describe("document stats", () => {
  it("counts words across blocks and ignores an atom's internals", () => {
    const editor = createEditor(
      doc(
        p(text("Hello")),
        { type: "image", attrs: { src: "https://example.com/a.png", alt: "secret caption" } },
        { type: "codeBlock", content: [text("const answer")] },
        p(text("world")),
      ),
    );
    // Hello, const, answer, world. The image alt is stored and not counted.
    expect(stats(editor)).toMatchObject({ words: 4, characters: 22, charactersNoSpaces: 21, blocks: 4 });
    expect(editor.getJSON().content?.[1]?.attrs?.alt).toBe("secret caption");
  });

  it("keeps a CJK word count after an edit inside a word", () => {
    const editor = open(doc(p(text("你好"))));
    expect(stats(editor).words).toBe(2);
    editor.commands.insertContentAt(1, "X");
    expect(editor.getText()).toBe("X你好");
    expect(stats(editor).words).toBe(3);
    editor.commands.insertContentAt(2, "y");
    expect(stats(editor).words).toBe(3);
  });

  it("counts a selection per block and clears it when the caret is empty", () => {
    const editor = open(doc(p(text("Hello")), p(text("world"))));
    editor.commands.setTextSelection({ from: 1, to: 6 });
    expect(stats(editor).selection).toEqual({ words: 1, characters: 5, charactersNoSpaces: 5 });
    expect(stats(editor).words).toBe(2);
    // "o" in the first paragraph and "w" in the second stay two words.
    editor.commands.setTextSelection({ from: 5, to: 9 });
    expect(stats(editor).selection?.words).toBe(2);
    editor.commands.setTextSelection(1);
    expect(stats(editor).selection).toBeNull();
  });

  it("refuses a paste that would pass the character limit and still allows a shorter edit", () => {
    const editor = open(doc(p(text("ab"))), createEditorExtensions({ core: { documentStats: { limit: { characters: 5 } } } }));
    expect(stats(editor).remaining).toBe(3);
    const end = () => editor.state.doc.content.size - 1;
    editor.commands.setTextSelection(end());
    editor.commands.insertContent("cdefgh");
    expect(editor.getText()).toBe("ab");
    editor.commands.setTextSelection(end());
    expect(editor.commands.insertContent("c")).toBe(true);
    expect(editor.getText()).toBe("abc");
    expect(stats(editor).remaining).toBe(2);
  });

  it("refuses a paste past the word limit, and a deletion frees a word", () => {
    const editor = open(doc(p(text("one two"))), createEditorExtensions({ core: { documentStats: { limit: { words: 2 } } } }));
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    editor.commands.insertContent(" three");
    expect(editor.getText()).toBe("one two");
    editor.commands.setTextSelection({ from: 4, to: 8 });
    expect(editor.commands.deleteSelection()).toBe(true);
    expect(stats(editor).words).toBe(1);
    expect(editor.commands.insertContent(" three")).toBe(true);
    expect(stats(editor).words).toBe(2);
  });

  it("leaves the extension out when document stats are off", () => {
    const editor = open(doc(p(text("Hello"))), createEditorExtensions({ core: { documentStats: false } }));
    expect(documentStatsKey.getState(editor.state)).toBeUndefined();
  });
});
