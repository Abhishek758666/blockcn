import { afterEach, describe, expect, it } from "vitest";
import type { Editor } from "@tiptap/core";
import { clampAskAIContext, collectAskAIContext } from "@/components/editor/ai/documentContext";
import { createEditor, doc, h, p, text } from "@/test/editor";

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});

/** Position just inside the paragraph with this text. */
function posIn(current: Editor, value: string): number {
  let found = -1;
  current.state.doc.descendants((node, pos) => {
    if (found === -1 && node.isText && node.text === value) found = pos + 1;
  });
  return found;
}

describe("collectAskAIContext", () => {
  const content = doc(
    h(1, "Trip plan"),
    p(text("one")),
    p(),
    p(text("two")),
    p(text("three")),
    p(text("current")),
    p(text("four")),
    { type: "image", attrs: { src: "https://x.test/a.png" } },
    p(text("five")),
    p(text("six")),
  );

  it("sends the current block, N non-empty blocks each side, and the title", () => {
    editor = createEditor(content);
    const pos = posIn(editor, "current");
    expect(collectAskAIContext(editor.state.doc, pos, pos, { blocksBefore: 2, blocksAfter: 2 })).toEqual({
      title: "Trip plan",
      before: "two\n\nthree",
      current: "current",
      after: "four\n\nfive",
    });
  });

  it("spans every block a selection covers", () => {
    editor = createEditor(content);
    const context = collectAskAIContext(editor.state.doc, posIn(editor, "three"), posIn(editor, "four") + 2, {
      blocksBefore: 1,
      blocksAfter: 1,
    });
    expect(context.current).toBe("three\n\ncurrent\n\nfour");
    expect(context.before).toBe("two");
    expect(context.after).toBe("five");
  });

  it("can leave out before/after and caps everything at maxChars", () => {
    editor = createEditor(content);
    const pos = posIn(editor, "current");
    expect(collectAskAIContext(editor.state.doc, pos, pos, { blocksBefore: 0, blocksAfter: 0 })).toEqual({
      title: "Trip plan",
      current: "current",
    });
    const tight = collectAskAIContext(editor.state.doc, pos, pos, { maxChars: 12 });
    expect(Object.values(tight).join("").length).toBe(12);
    expect(tight).toEqual({ title: "Trip plan", current: "cur" });
  });

  it("works at the document edges and without a heading", () => {
    editor = createEditor(doc(p(text("only"))));
    expect(collectAskAIContext(editor.state.doc, 1, 1)).toEqual({ current: "only" });
  });
});

describe("clampAskAIContext", () => {
  it("keeps the text nearest the cursor and shares space between before and after", () => {
    expect(clampAskAIContext({ before: "0123456789", current: "C", after: "abcdefghij" }, 7)).toEqual({
      before: "789",
      current: "C",
      after: "abc",
    });
    expect(clampAskAIContext({ before: "0123456789", after: "ab" }, 6)).toEqual({ before: "6789", after: "ab" });
  });
});
