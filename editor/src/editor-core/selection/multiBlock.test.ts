import type { Editor, JSONContent } from "@tiptap/core";
import { isNodeRangeSelection } from "@tiptap/extension-node-range";
import { afterEach, expect, it } from "vitest";
import { defaultSideMenuItems } from "@/components/editor/sideMenuItems";
import { createEditor, doc, p, text } from "@/test/editor";
import {
  colorSelectedBlocks,
  deleteSelectedBlocks,
  moveSelectedBlocks,
  selectedTopLevelBlocks,
  turnSelectedBlocksInto,
} from "./multiBlock";

let editor: Editor;

afterEach(() => {
  editor?.destroy();
});

function paragraphs(words: string[]) {
  return doc(...words.map((word) => p(text(word))));
}

function json(): JSONContent {
  return editor.getJSON() as JSONContent;
}

function types() {
  return json().content?.map((node) => node.type);
}

function words() {
  return json().content?.map((node) => node.content?.[0]?.text ?? "") ?? [];
}

/** Dispatches through the keymap. `keyboardShortcut` drops selection-only transactions. */
function press(shortcut: string) {
  const parts = shortcut.split("-");
  const key = parts.at(-1) === "a" ? "a" : (parts.at(-1) ?? "");
  const event = new KeyboardEvent("keydown", {
    key,
    ctrlKey: parts.includes("Mod"),
    shiftKey: parts.includes("Shift"),
    altKey: parts.includes("Alt"),
  });
  editor.view.someProp("handleKeyDown", (handler) => handler(editor.view, event));
}

it("Shift-Arrow from a block edge extends a block selection", () => {
  editor = createEditor(paragraphs(["one", "two", "three"]));
  // "one" occupies positions 1..3; 4 is the end of that block.
  editor.commands.setTextSelection(4);
  press("Shift-ArrowDown");
  expect(isNodeRangeSelection(editor.state.selection)).toBe(true);
  expect(selectedTopLevelBlocks(editor.state).map((block) => block.node.textContent)).toEqual(["one", "two"]);
});

it("Shift-Arrow inside a block stays a text selection", () => {
  editor = createEditor(doc(p(text("hello")), p(text("there"))));
  editor.commands.setTextSelection(3);
  press("Shift-ArrowDown");
  expect(isNodeRangeSelection(editor.state.selection)).toBe(false);
});

it("Mod-a selects the current block, and the next press selects every block", () => {
  editor = createEditor(paragraphs(["a", "b", "c", "d", "e"]));
  editor.commands.setTextSelection(1);
  press("Mod-a");
  expect(selectedTopLevelBlocks(editor.state)).toHaveLength(1);
  expect(editor.state.selection.visible).toBe(true);
  press("Mod-a");
  expect(selectedTopLevelBlocks(editor.state)).toHaveLength(5);
  expect(editor.state.selection.visible).toBe(true);
});

it("deletes five selected blocks in one undo step", () => {
  editor = createEditor(paragraphs(["a", "b", "c", "d", "e"]));
  editor.commands.setTextSelection(1);
  press("Mod-a");
  press("Mod-a");
  expect(deleteSelectedBlocks(editor)).toBe(true);
  expect(words().filter(Boolean)).toEqual([]);
  editor.commands.undo();
  expect(words()).toEqual(["a", "b", "c", "d", "e"]);
});

it("turns three selected blocks into one list in one undo step", () => {
  editor = createEditor(paragraphs(["a", "b", "c", "d"]));
  editor.commands.setTextSelection(2);
  press("Shift-ArrowDown");
  press("Shift-ArrowDown");
  expect(selectedTopLevelBlocks(editor.state)).toHaveLength(3);
  expect(turnSelectedBlocksInto(editor, "bulletList")).toBe(true);
  expect(types()).toEqual(["bulletList", "paragraph"]);
  const list = json().content?.[0];
  expect(list?.content?.map((item) => item.content?.[0]?.content?.[0]?.text)).toEqual(["a", "b", "c"]);
  editor.commands.undo();
  expect(words()).toEqual(["a", "b", "c", "d"]);
});

it("serializes the block selection for copy", () => {
  editor = createEditor(paragraphs(["a", "b", "c"]));
  editor.commands.setTextSelection(1);
  press("Mod-a");
  press("Shift-ArrowDown");
  const copied = editor.state.selection.content().toJSON();
  expect(copied).toMatchObject({
    content: [
      { type: "paragraph", content: [{ type: "text", text: "a" }] },
      { type: "paragraph", content: [{ type: "text", text: "b" }] },
    ],
  });
});

it("moves the selected blocks together", () => {
  editor = createEditor(paragraphs(["a", "b", "c"]));
  editor.commands.setTextSelection(1);
  press("Mod-a");
  press("Shift-ArrowDown");
  expect(moveSelectedBlocks(editor, 1)).toBe(true);
  expect(words()).toEqual(["c", "a", "b"]);
  editor.commands.undo();
  expect(words()).toEqual(["a", "b", "c"]);
});

it("colors every selected block in one step", () => {
  editor = createEditor(paragraphs(["a", "b"]));
  editor.commands.setTextSelection(1);
  press("Mod-a");
  press("Mod-a");
  expect(colorSelectedBlocks(editor, "var(--blockcn-text-red)")).toBe(true);
  for (const node of json().content ?? []) {
    expect(node.content?.[0]?.marks?.some((mark) => mark.attrs?.color === "var(--blockcn-text-red)")).toBe(true);
  }
  editor.commands.undo();
  expect(json().content?.[0]?.content?.[0]?.marks).toBeUndefined();
});

it("offers turn-into only when every selected block can take it", () => {
  editor = createEditor(doc(p(text("a")), { type: "horizontalRule" }, p(text("b"))));
  editor.commands.setTextSelection(1);
  press("Mod-a");
  press("Mod-a");
  const turn = defaultSideMenuItems().find((item) => item.id === "turn-into");
  const bullet = turn?.items?.find((item) => item.id === "bulletList");
  expect(bullet?.when?.(editor, null)).toBe(false);
});
