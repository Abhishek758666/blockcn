import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { afterEach, expect, it } from "vitest";
import { getTopLevelBlockAt, type TopLevelBlock } from "@/editor-core/commands/blockCommands";
import { defaultSideMenuItems, listItemReferenceRect, outermostList, quoteParagraphRule, resolveSideMenuItems } from "@/components/editor/SideMenu";
import { canMoveBlock, moveMenuBlock } from "@/components/editor/sideMenuItems";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { blockSelection } from "@/editor-core/selection/multiBlock";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { createEditor, doc, p, text } from "@/test/editor";

let editor: Editor;

afterEach(() => {
  editor?.destroy();
});

it("exports the default block menu so callers can drop an item", () => {
  editor = createEditor(doc(p(text("Hello"))));
  const block = getTopLevelBlockAt(editor.view, 1);
  const items = defaultSideMenuItems().filter((item) => item.id !== "delete");
  const visible = items.filter((item) => item.when?.(editor, block) ?? true).map((item) => item.id);

  expect(visible).toEqual([
    "turn-into",
    "color",
    "duplicate",
    "move-up",
    "move-down",
    "copy-link",
    "outline-section",
    "outline-subsection",
  ]);
});

it("hides outline items on a block that cannot be pinned", () => {
  editor = createEditor(doc({ type: "codeBlock", content: [text("const a")] }));
  const block = getTopLevelBlockAt(editor.view, 1);
  const visible = defaultSideMenuItems()
    .filter((item) => item.when?.(editor, block) ?? true)
    .map((item) => item.label);

  expect(visible).toContain("Turn into");
  expect(visible).toContain("Delete");
  expect(visible).not.toContain("Add as section");
});

it("reorders and filters side-menu items", () => {
  editor = createEditor(doc(p(text("Hello"))));
  const block = getTopLevelBlockAt(editor.view, 1);
  const source = defaultSideMenuItems();
  const ordered = resolveSideMenuItems(source, {
    editor,
    block,
    items: ["delete", "duplicate"],
  }).map((item) => item.id);
  expect(ordered).toEqual(["delete", "duplicate"]);
  const filtered = resolveSideMenuItems(source, {
    editor,
    block,
    filterItems: (item) => item.id !== "delete" && item.id !== "color",
  }).map((item) => item.id);
  expect(filtered).not.toContain("delete");
  expect(filtered).not.toContain("color");
  expect(filtered[0]).toBe("turn-into");
});

function blockWith(value: string): TopLevelBlock {
  let found: TopLevelBlock | null = null;
  editor.state.doc.descendants((node, pos) => {
    if (found || !node.isTextblock || node.textContent !== value) return;
    found = { node, pos, end: pos + node.nodeSize };
    return false;
  });
  if (!found) throw new Error(`missing block ${value}`);
  return found;
}

function texts() {
  return editor.state.doc.textContent;
}

it("moves a block up and down in one undo step, and disables the edges", () => {
  editor = createEditor(doc(p(text("one")), p(text("two")), p(text("three"))));
  const first = blockWith("one");
  const last = blockWith("three");
  expect(canMoveBlock(editor, first, -1)).toBe(false);
  expect(canMoveBlock(editor, last, 1)).toBe(false);
  expect(moveMenuBlock(editor, blockWith("two"), -1)).toBe(true);
  expect(texts()).toBe("twoonethree");
  editor.commands.undo();
  expect(texts()).toBe("onetwothree");
  expect(moveMenuBlock(editor, blockWith("two"), 1)).toBe(true);
  expect(texts()).toBe("onethreetwo");
  editor.commands.undo();
  expect(texts()).toBe("onetwothree");
});

it("moves a multi-block selection in one undo step", () => {
  editor = createEditor(doc(p(text("one")), p(text("two")), p(text("three"))));
  const one = blockWith("one");
  const two = blockWith("two");
  editor.view.dispatch(editor.state.tr.setSelection(blockSelection(editor.state.doc, one.pos, two.end)));
  expect(moveMenuBlock(editor, two, 1)).toBe(true);
  expect(texts()).toBe("threeonetwo");
  editor.commands.undo();
  expect(texts()).toBe("onetwothree");
});

it("keeps the side menu off a paragraph inside a quote", () => {
  editor = createEditor(
    doc(
      {
        type: "blockquote",
        content: [
          p(text("quoted")),
          { type: "bulletList", content: [{ type: "listItem", content: [p(text("item"))] }] },
        ],
      },
      p(text("after")),
    ),
  );
  const quote = editor.state.doc.firstChild!;
  const quoted = quote.child(0);
  const item = quote.child(1).child(0);
  const score = (node: PMNode, parent: PMNode | null) => quoteParagraphRule.evaluate({ node, parent } as never);

  expect(score(quoted, quote)).toBe(1000);
  expect(score(editor.state.doc.child(1), editor.state.doc)).toBe(0);
  expect(score(item.child(0), item)).toBe(0);
  expect(score(quote, editor.state.doc)).toBe(0);
});

it("places a list handle on the list gutter, including for a nested item", () => {
  const item = new DOMRect(40, 10, 200, 24);
  const list = new DOMRect(16, 8, 240, 80);
  const rect = listItemReferenceRect(item, list, "ltr");
  expect(rect.left).toBe(list.left);
  expect(rect.top).toBe(item.top);
  expect(rect.right).toBe(item.right);
  const rtl = listItemReferenceRect(item, list, "rtl");
  expect(rtl.right).toBe(list.right);
  expect(rtl.left).toBe(item.left);

  const ul = document.createElement("ul");
  const li = document.createElement("li");
  const nested = document.createElement("ol");
  const child = document.createElement("li");
  ul.append(li);
  li.append(nested);
  nested.append(child);
  expect(outermostList(child)).toBe(ul);
  expect(outermostList(li)).toBe(ul);
  expect(outermostList(document.createElement("p"))).toBeNull();
});

it("moves a block inside a toggle or a column, not out of it", () => {
  editor = createEditor(
    doc({ type: "toggle", attrs: { open: true }, content: [p(text("A")), p(text("B"))] }, p(text("after"))),
  );
  expect(moveMenuBlock(editor, blockWith("B"), -1)).toBe(true);
  expect(texts()).toBe("BAafter");
  expect(canMoveBlock(editor, blockWith("B"), -1)).toBe(false);
  expect(editor.state.doc.firstChild?.type.name).toBe("toggle");
  editor.commands.undo();
  expect(texts()).toBe("ABafter");

  editor.destroy();
  editor = createEditor(
    doc({
      type: "columns",
      content: [
        { type: "column", attrs: { width: 50 }, content: [p(text("A")), p(text("B"))] },
        { type: "column", attrs: { width: 50 }, content: [p(text("C"))] },
      ],
    }),
    [...editorExtensions, ...columnsExtensions],
  );
  expect(canMoveBlock(editor, blockWith("B"), 1)).toBe(false);
  expect(moveMenuBlock(editor, blockWith("B"), -1)).toBe(true);
  expect(texts()).toBe("BAC");
  editor.commands.undo();
  expect(texts()).toBe("ABC");
});