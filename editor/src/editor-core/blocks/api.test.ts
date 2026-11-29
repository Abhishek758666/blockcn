import { Editor } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { createEditor, doc, p, text } from "@/test/editor";

const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function para(id: string, value: string) {
  return { type: "paragraph", attrs: { blockId: id }, content: [{ type: "text", text: value }] };
}

function open(content = doc(para("a", "one"), para("b", "two")), extensions = createEditorExtensions()) {
  const editor = createEditor(content, extensions);
  editors.push(editor);
  return editor;
}

describe("block API", () => {
  it("does not assign ids just by reading the document", () => {
    const editor = open(doc(p(text("hi"))));
    const before = JSON.stringify(editor.getJSON());
    expect(before).not.toContain("blockId");
    expect(editor.blocks.document[0]?.text).toBe("hi");
    expect(editor.blocks.document[0]?.id).toBeNull();
    expect(JSON.stringify(editor.getJSON())).toBe(before);
  });

  it("inserts, updates, moves, replaces, and removes in one undo step each", () => {
    const editor = open();
    expect(editor.blocks.getBlock("a")?.text).toBe("one");
    expect(editor.blocks.insertBlocks([{ type: "paragraph", text: "mid" }], "b", "before")).toBe(true);
    expect(editor.blocks.document.map((block) => block.text)).toEqual(["one", "mid", "two"]);
    editor.commands.undo();
    expect(editor.blocks.document.map((block) => block.text)).toEqual(["one", "two"]);

    expect(editor.blocks.updateBlock("a", { text: "ONE", props: { textAlign: "center" } })).toBe(true);
    expect(editor.blocks.getBlock("a")).toMatchObject({ text: "ONE", props: { textAlign: "center" } });
    editor.commands.undo();
    expect(editor.blocks.getBlock("a")?.text).toBe("one");

    expect(editor.blocks.moveBlock("b", "a", "before")).toBe(true);
    expect(editor.blocks.document.map((block) => block.id)).toEqual(["b", "a"]);
    editor.commands.undo();
    expect(editor.blocks.document.map((block) => block.id)).toEqual(["a", "b"]);

    expect(editor.blocks.replaceBlocks(["a"], [{ id: "c", type: "paragraph", text: "replaced" }])).toBe(true);
    expect(editor.blocks.getBlock("a")).toBeNull();
    expect(editor.blocks.getBlock("c")?.text).toBe("replaced");
    editor.commands.undo();
    expect(editor.blocks.getBlock("a")?.text).toBe("one");

    expect(editor.blocks.removeBlocks(["b"])).toBe(true);
    expect(editor.blocks.document.map((block) => block.id)).toEqual(["a"]);
    editor.commands.undo();
    expect(editor.blocks.getBlock("b")?.text).toBe("two");
  });

  it("nests a block inside a toggle and a column", () => {
    const toggle = open(
      doc({
        type: "toggle",
        attrs: { blockId: "toggle", open: true },
        content: [para("summary", "Summary")],
      }),
    );
    expect(toggle.blocks.insertBlocks([{ type: "paragraph", text: "Hidden" }], "toggle", "nested")).toBe(true);
    expect(toggle.blocks.getBlock("toggle")?.content?.map((block) => block.text)).toEqual(["Summary", "Hidden"]);
    toggle.commands.undo();
    expect(toggle.blocks.getBlock("toggle")?.content?.map((block) => block.text)).toEqual(["Summary"]);

    const columns = open(
      doc({
        type: "columns",
        attrs: { blockId: "cols" },
        content: [
          { type: "column", attrs: { blockId: "left", width: 50 }, content: [para("left-p", "A")] },
          { type: "column", attrs: { blockId: "right", width: 50 }, content: [para("right-p", "B")] },
        ],
      }),
      [...createEditorExtensions(), ...columnsExtensions],
    );
    expect(columns.blocks.insertBlocks([{ type: "paragraph", text: "C" }], "left", "nested")).toBe(true);
    expect(columns.blocks.getBlock("left")?.content?.map((block) => block.text)).toEqual(["A", "C"]);
  });

  it("applies an insert on a collaborative editor", () => {
    const ydoc = new Y.Doc();
    const writer = new Editor({
      extensions: [...createEditorExtensions({ history: false }), Collaboration.configure({ document: ydoc })],
      content: doc(p(text("seed"))),
    });
    writer.commands.setContent(doc(para("a", "one")));
    const reader = new Editor({
      extensions: [...createEditorExtensions({ history: false }), Collaboration.configure({ document: ydoc })],
    });
    editors.push(writer, reader);
    expect(writer.blocks.getBlock("a")?.text).toBe("one");
    expect(writer.blocks.insertBlocks([{ id: "b", type: "paragraph", text: "two" }], "a", "after")).toBe(true);
    expect(reader.blocks.document.map((block) => block.text)).toEqual(["one", "two"]);
  });
});

// Audit 2026-11-15 round 2 (FIX_PROGRESS "Round 8 audit", K1–K2). Fixed; kept as regression tests.
describe("audit round 2: block API (known bugs)", () => {
  it("K1 removeBlocks with a duplicated id removes only that block", () => {
    const editor = open(doc(para("a", "one"), para("b", "two"), para("c", "three")));
    editor.blocks.removeBlocks(["a", "a"]);
    expect(editor.blocks.document.map((block) => block.text)).toEqual(["two", "three"]);
  });

  it("K2 insertBlocks never produces a schema-invalid document", () => {
    const editor = open();
    try {
      editor.blocks.insertBlocks([{ type: "bulletList" }], "b", "after");
    } catch {
      // Refusing with an error is acceptable.
    }
    expect(() => editor.state.doc.check()).not.toThrow();
  });
});
