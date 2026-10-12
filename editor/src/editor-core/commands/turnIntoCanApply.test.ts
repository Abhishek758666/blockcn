import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { mathExtensions } from "@/components/editor/addons/math";
import { createMentionExtensions } from "@/components/editor/addons/mentions";
import { tocExtensions } from "@/components/editor/addons/toc";
import { defaultSideMenuItems } from "@/components/editor/sideMenuItems";
import {
  CORE_TURN_INTO_ITEMS,
  mergeTurnIntoItems,
  type TopLevelBlock,
  type TurnIntoItem,
} from "@/editor-core/commands/blockCommands";
import { createEditor, doc, fullSchemaExtensions, h, p, text } from "@/test/editor";

let editor: Editor;
afterEach(() => editor?.destroy());

function setup(...content: JSONContent[]) {
  editor = createEditor(doc(...content), [
    ...fullSchemaExtensions,
    ...columnsExtensions,
    ...mathExtensions,
    ...createMentionExtensions(),
    ...tocExtensions,
  ]);
  return editor;
}

const block = (index: number): TopLevelBlock => {
  let pos = 0;
  for (let i = 0; i < index; i += 1) pos += editor.state.doc.child(i).nodeSize;
  const node = editor.state.doc.child(index);
  return { node, pos, end: pos + node.nodeSize };
};
const item = (id: string): TurnIntoItem => {
  const found = mergeTurnIntoItems(CORE_TURN_INTO_ITEMS, editor.storage.editorCommands.turnInto).find(
    (entry) => entry.id === id,
  );
  if (!found) throw new Error(`no turn-into item ${id}`);
  return found;
};
const canApply = (id: string, index: number) => item(id).canApply?.(editor, block(index)) ?? true;

const list = (...items: string[]): JSONContent => ({
  type: "bulletList",
  content: items.map((value) => ({ type: "listItem", content: [p(text(value))] })),
});

describe("B6: Turn into only offers what it can do without losing content", () => {
  it("Mention: only a single text paragraph", async () => {
    setup(
      p(text("Ada")),
      h(2, "Heading"),
      list("a", "b"),
      { type: "callout", content: [p(text("one")), p(text("two"))] },
      p(text("bold", [{ type: "bold" }]), { type: "hardBreak" }, text("x")),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(canApply("mention", 0)).toBe(true);
    expect(canApply("mention", 1)).toBe(false);
    expect(canApply("mention", 2)).toBe(false);
    expect(canApply("mention", 3)).toBe(false);
    expect(canApply("mention", 4)).toBe(false);
  });

  it("Math block: textblocks only; Table of contents: empty blocks only", async () => {
    setup(p(text("x^2")), list("a", "b"), p(), { type: "tocBlock" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(canApply("blockMath", 0)).toBe(true);
    expect(canApply("blockMath", 1)).toBe(false);
    expect(canApply("tocBlock", 0)).toBe(false);
    expect(canApply("tocBlock", 2)).toBe(true);
  });

  it("core text items aren't offered on atoms, tables or columns", async () => {
    setup(
      { type: "image", attrs: { src: "https://x.test/a.png" } },
      {
        type: "columns",
        content: [
          { type: "column", attrs: { width: 50 }, content: [p(text("l"))] },
          { type: "column", attrs: { width: 50 }, content: [p(text("r"))] },
        ],
      },
      p(text("plain")),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    for (const id of ["paragraph", "heading1", "bulletList", "codeBlock"]) {
      expect(canApply(id, 0)).toBe(false);
      expect(canApply(id, 1)).toBe(false);
      expect(canApply(id, 2)).toBe(true);
    }
  });

  it("the side menu hides items that can't apply", async () => {
    setup(h(2, "Heading"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const turnInto = defaultSideMenuItems({ turnInto: editor.storage.editorCommands.turnInto }).find(
      (entry) => entry.id === "turn-into",
    )!;
    const visible = turnInto.items!.filter((entry) => entry.when?.(editor, block(0)) ?? true).map((entry) => entry.id);
    expect(visible).toContain("heading1");
    expect(visible).not.toContain("mention");
    expect(visible).not.toContain("tocBlock");
  });
});

describe("R12: containers holding atoms or tables", () => {
  const image = { type: "image", attrs: { src: "https://x.test/a.png" } };
  const table = {
    type: "table",
    content: [{ type: "tableRow", content: [{ type: "tableCell", content: [p(text("cell"))] }] }],
  };
  const TEXT_ITEMS = ["paragraph", "heading1", "heading2", "heading3", "bulletList", "orderedList", "taskList", "blockquote", "codeBlock"];

  it("text items aren't offered on a toggle, callout, quote or list that holds an image or a table", () => {
    setup(
      { type: "toggle", content: [p(text("summary")), image] },
      { type: "callout", content: [p(text("intro")), table] },
      { type: "blockquote", content: [p(text("q")), { type: "horizontalRule" }] },
      { type: "bulletList", content: [{ type: "listItem", content: [p(text("one")), image] }] },
    );
    for (let index = 0; index < 4; index += 1) {
      for (const id of TEXT_ITEMS) expect(canApply(id, index), `${id} on block ${index}`).toBe(false);
    }
  });

  it("apply refuses too, so nothing is deleted", () => {
    setup({ type: "toggle", content: [p(text("summary")), image] });
    const before = JSON.stringify(editor.getJSON());
    item("paragraph").apply(editor, block(0));
    item("codeBlock").apply(editor, block(0));
    expect(JSON.stringify(editor.getJSON())).toBe(before);
  });

  it("containers of text (nested lists, quotes, code) still convert", () => {
    setup(
      { type: "toggle", content: [p(text("a")), list("b", "c")] },
      { type: "blockquote", content: [p(text("q")), { type: "codeBlock", content: [text("x")] }] },
    );
    for (const id of TEXT_ITEMS) {
      expect(canApply(id, 0), id).toBe(true);
      expect(canApply(id, 1), id).toBe(true);
    }
  });
});
