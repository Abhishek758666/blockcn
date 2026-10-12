import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import {
  TURN_INTO_TYPES,
  deleteBlock,
  duplicateBlock,
  getTopLevelBlockAt,
  insertParagraphAfter,
  mergeTurnIntoItems,
  turnBlockInto,
  type TurnIntoItem,
} from "@/editor-core/commands/blockCommands";
import { stripNullBlockIds } from "@/editor-core/schema/blockId";
import { createEditor, doc, h, p, text } from "@/test/editor";

let editor: Editor;

afterEach(() => {
  editor?.destroy();
});

function setup(content: JSONContent) {
  editor = createEditor(content);
  return editor;
}

/** Top-level block containing `pos` (defaults to the first block). */
const blockAt = (pos = 1) => getTopLevelBlockAt(editor.view, pos)!;

/** Compact outline of the doc: type (+ heading level) and text of each top-level block. */
const outline = () =>
  editor.getJSON().content!.map((node) => {
    const type = node.type === "heading" ? `heading${node.attrs!.level}` : node.type;
    return [type, editor.schema.nodeFromJSON(node).textContent];
  });

const ul = (...items: string[]): JSONContent => ({
  type: "bulletList",
  content: items.map((item) => ({ type: "listItem", content: [p(text(item))] })),
});
const quote = (...lines: string[]): JSONContent => ({
  type: "blockquote",
  content: lines.map((line) => p(text(line))),
});
const code = (value: string): JSONContent => ({ type: "codeBlock", content: [text(value)] });

describe("getTopLevelBlockAt", () => {
  it("resolves the top-level block from any depth", () => {
    setup(doc(p(text("a")), ul("x", "y")));
    const block = blockAt(6);
    expect(block.node.type.name).toBe("bulletList");
    expect(block.pos).toBe(3);
    expect(block.end).toBe(editor.state.doc.content.size);
  });

  it("returns null outside the doc or between blocks", () => {
    setup(doc(p(text("a"))));
    expect(getTopLevelBlockAt(editor.view, -1)).toBeNull();
    expect(getTopLevelBlockAt(editor.view, 0)).toBeNull();
    expect(getTopLevelBlockAt(editor.view, 999)).toBeNull();
  });
});

describe("mergeTurnIntoItems", () => {
  const item = (id: string, label: string): TurnIntoItem => ({
    id,
    label,
    icon: (() => null) as unknown as TurnIntoItem["icon"],
    isActive: () => false,
    apply: () => {},
  });

  it("appends new ids and replaces an existing id in place", () => {
    const paragraph = item("paragraph", "Paragraph");
    const text = item("paragraph", "Text");
    const callout = item("callout", "Callout");
    const merged = mergeTurnIntoItems([paragraph, item("heading1", "Heading 1")], [text, callout]);

    expect(merged.map((entry) => [entry.id, entry.label])).toEqual([
      ["paragraph", "Text"],
      ["heading1", "Heading 1"],
      ["callout", "Callout"],
    ]);
    expect(merged[0]).toBe(text);
    expect(TURN_INTO_TYPES).toContain("paragraph");
  });
});

describe("turnBlockInto", () => {
  it("exposes the text-like conversions", () => {
    expect(TURN_INTO_TYPES).toEqual([
      "paragraph",
      "heading1",
      "heading2",
      "heading3",
      "bulletList",
      "orderedList",
      "taskList",
      "blockquote",
      "codeBlock",
      "callout",
      "toggle",
    ]);
  });

  it.each([
    ["paragraph", "paragraph"],
    ["heading1", "heading1"],
    ["heading2", "heading2"],
    ["heading3", "heading3"],
    ["bulletList", "bulletList"],
    ["orderedList", "orderedList"],
    ["taskList", "taskList"],
    ["blockquote", "blockquote"],
    ["codeBlock", "codeBlock"],
  ] as const)("paragraph -> %s", (type, expected) => {
    setup(doc(p(text("one")), p(text("two"))));
    turnBlockInto(editor, blockAt(), type);
    expect(outline()).toEqual([
      [expected, "one"],
      ["paragraph", "two"],
    ]);
  });

  it("only touches the targeted block", () => {
    setup(doc(p(text("one")), p(text("two"))));
    turnBlockInto(editor, blockAt(6), "heading2");
    // StarterKit's TrailingNode re-adds a paragraph once the last block isn't one.
    expect(outline()).toEqual([
      ["paragraph", "one"],
      ["heading2", "two"],
      ["paragraph", ""],
    ]);
  });

  it("heading -> paragraph and code block -> heading", () => {
    setup(doc(h(2, "title"), code("x = 1"), p(text("end"))));
    turnBlockInto(editor, blockAt(), "paragraph");
    turnBlockInto(editor, blockAt(9), "heading1");
    expect(outline()).toEqual([
      ["paragraph", "title"],
      ["heading1", "x = 1"],
      ["paragraph", "end"],
    ]);
  });

  it("toggling a code block into codeBlock unwraps it to a paragraph", () => {
    setup(doc(code("x = 1"), p(text("end"))));
    turnBlockInto(editor, blockAt(), "codeBlock");
    expect(outline()).toEqual([
      ["paragraph", "x = 1"],
      ["paragraph", "end"],
    ]);
  });

  it("converts a single-item list into a paragraph", () => {
    setup(doc(ul("a"), p(text("two"))));
    turnBlockInto(editor, blockAt(), "paragraph");
    expect(outline()).toEqual([
      ["paragraph", "a"],
      ["paragraph", "two"],
    ]);
  });

  it("converts a bullet list into an ordered list", () => {
    setup(doc(ul("a", "b"), p(text("end"))));
    turnBlockInto(editor, blockAt(), "orderedList");
    expect(outline()).toEqual([
      ["orderedList", "ab"],
      ["paragraph", "end"],
    ]);
  });

  it("ignores types without a text-like conversion", () => {
    setup(doc(p(text("one"))));
    const before = editor.getJSON();
    turnBlockInto(editor, blockAt(), "heading4");
    turnBlockInto(editor, blockAt(), "horizontalRule");
    expect(editor.getJSON()).toEqual(before);
  });

  it("converts every item of a multi-item list", () => {
    setup(doc(ul("a", "b"), p(text("end"))));
    turnBlockInto(editor, blockAt(), "paragraph");
    expect(outline()).toEqual([
      ["paragraph", "a"],
      ["paragraph", "b"],
      ["paragraph", "end"],
    ]);
  });

  it.each([
    ["callout", { emoji: "💡", color: "yellow" }],
    ["toggle", { open: true }],
  ] as const)("%s wraps the whole block with default attrs, and unwraps when applied again", (type, attrs) => {
    setup(doc(ul("a", "b"), p(text("end"))));
    turnBlockInto(editor, blockAt(), type);
    const wrapped = editor.state.doc.child(0);
    expect(wrapped.type.name).toBe(type);
    expect(wrapped.attrs).toMatchObject(attrs);
    expect(wrapped.childCount).toBe(1);
    expect(wrapped.child(0).type.name).toBe("bulletList");
    expect(outline()).toEqual([
      [type, "ab"],
      ["paragraph", "end"],
    ]);

    turnBlockInto(editor, blockAt(), type);
    expect(outline()).toEqual([
      ["bulletList", "ab"],
      ["paragraph", "end"],
    ]);
  });

  it("wraps a paragraph in a callout and unwraps it back to the same paragraph", () => {
    setup(doc(p(text("one")), p(text("two"))));
    const before = editor.getJSON();
    turnBlockInto(editor, blockAt(), "callout");
    expect(outline()[0]).toEqual(["callout", "one"]);
    turnBlockInto(editor, blockAt(), "callout");
    expect(editor.getJSON()).toEqual(before);
  });

  it("turns a callout into a top-level heading", () => {
    setup(doc({ type: "callout", attrs: { emoji: "💡", color: "yellow" }, content: [p(text("c"))] }, p(text("end"))));
    turnBlockInto(editor, blockAt(), "heading1");
    expect(outline()).toEqual([
      ["heading1", "c"],
      ["paragraph", "end"],
    ]);
  });

  it("turns a blockquote into a top-level heading", () => {
    setup(doc(quote("q"), p(text("end"))));
    turnBlockInto(editor, blockAt(), "heading1");
    expect(outline()).toEqual([
      ["heading1", "q"],
      ["paragraph", "end"],
    ]);
  });

  it("a quote with several paragraphs becomes a heading followed by paragraphs", () => {
    setup(doc(quote("first", "second"), p(text("end"))));
    turnBlockInto(editor, blockAt(), "heading2");
    expect(outline()).toEqual([
      ["heading2", "first"],
      ["paragraph", "second"],
      ["paragraph", "end"],
    ]);
  });

  it("a multi-item list becomes one heading per item", () => {
    setup(doc(ul("a", "b"), p(text("end"))));
    turnBlockInto(editor, blockAt(), "heading3");
    expect(outline()).toEqual([
      ["heading3", "a"],
      ["heading3", "b"],
      ["paragraph", "end"],
    ]);
  });

  it("a list becomes one code block with a line per item", () => {
    setup(doc(ul("a", "b")));
    turnBlockInto(editor, blockAt(), "codeBlock");
    expect(editor.state.doc.child(0).type.name).toBe("codeBlock");
    expect(editor.state.doc.child(0).textContent).toBe("a\nb");
  });
});

describe("duplicateBlock", () => {
  it.each([
    ["paragraph", p(text("one"))],
    ["heading", h(2, "one")],
    ["list", ul("a", "b")],
    ["blockquote", quote("q1", "q2")],
    ["code block", code("x = 1")],
    ["empty paragraph", p()],
  ])("inserts a copy of a %s right after it", (_, block) => {
    setup(doc(block, p(text("after"))));
    duplicateBlock(editor, blockAt());
    const [first, second, third] = editor.getJSON().content!;
    expect(second).toEqual(first);
    expect(third).toEqual(stripNullBlockIds(editor.schema.nodeFromJSON(p(text("after"))).toJSON()));
  });

  it("copies block attributes such as the outline pin", () => {
    setup(doc({ type: "paragraph", attrs: { outline: "section" }, content: [text("pinned")] }));
    duplicateBlock(editor, blockAt());
    expect(editor.getJSON().content!.map((node) => node.attrs?.outline)).toEqual(["section", "section"]);
  });
});

describe("deleteBlock", () => {
  it.each([
    ["paragraph", p(text("one"))],
    ["heading", h(1, "one")],
    ["list", ul("a", "b")],
    ["blockquote", quote("q1", "q2")],
    ["code block", code("x")],
  ])("removes a whole %s", (_, block) => {
    setup(doc(block, p(text("after"))));
    deleteBlock(editor, blockAt());
    expect(outline()).toEqual([["paragraph", "after"]]);
  });

  it("removes a block in the middle", () => {
    setup(doc(p(text("a")), p(text("b")), p(text("c"))));
    deleteBlock(editor, blockAt(4));
    expect(outline()).toEqual([
      ["paragraph", "a"],
      ["paragraph", "c"],
    ]);
  });

  it("leaves an empty paragraph when deleting the only block", () => {
    setup(doc(h(1, "only")));
    deleteBlock(editor, blockAt());
    expect(outline()).toEqual([["paragraph", ""]]);
  });
});

describe("insertParagraphAfter", () => {
  it.each([
    ["paragraph", p(text("one"))],
    ["heading", h(2, "one")],
    ["list", ul("a", "b")],
    ["blockquote", quote("q1", "q2")],
    ["code block", code("x = 1")],
    ["empty paragraph", p()],
  ])("adds an empty paragraph after a %s and moves the cursor into it", (_, block) => {
    setup(doc(block, p(text("after"))));
    const target = blockAt();
    insertParagraphAfter(editor, target);

    const inserted = editor.state.doc.child(1);
    expect(inserted.type.name).toBe("paragraph");
    expect(inserted.content.size).toBe(0);
    expect(editor.state.doc.childCount).toBe(3);
    expect(editor.state.selection.empty).toBe(true);
    expect(editor.state.selection.from).toBe(target.end + 1);
    expect(editor.state.selection.$from.parent).toBe(inserted);
  });

  it("works on the last block of the doc", () => {
    setup(doc(p(text("only"))));
    insertParagraphAfter(editor, blockAt());
    expect(outline()).toEqual([
      ["paragraph", "only"],
      ["paragraph", ""],
    ]);
    expect(editor.state.selection.$from.parent).toBe(editor.state.doc.lastChild);
  });
});
