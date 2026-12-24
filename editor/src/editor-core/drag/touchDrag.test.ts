import type { JSONContent } from "@tiptap/core";
import { expect, it } from "vitest";
import { createEditorExtensions } from "../schema/extensions";
import { blockSelection } from "../selection/multiBlock";
import { createEditor, doc, p, text } from "../../test/editor";
import {
  blocksToDrag,
  boundaryClientY,
  dropBoundary,
  idleTouchDrag,
  moveTopLevelBlocks,
  reduceTouchDrag,
  touchDragScroll,
  type TouchDragInput,
  type TouchDragState,
} from "./touchDrag";

function reduce(events: TouchDragInput[]) {
  let state: TouchDragState = idleTouchDrag();
  const effects: string[] = [];
  for (const event of events) {
    const result = reduceTouchDrag(state, event);
    state = result.state;
    effects.push(result.effect);
  }
  return { state, effects };
}

const down = { type: "down" as const, pointerId: 1, point: { x: 10, y: 10 }, time: 0 };

it("starts a drag after the long press and drops on release", () => {
  const { state, effects } = reduce([
    down,
    { type: "tick", pointerId: 1, time: 349 },
    { type: "tick", pointerId: 1, time: 350 },
    { type: "move", pointerId: 1, point: { x: 10, y: 40 }, time: 400 },
    { type: "up", pointerId: 1, time: 500 },
  ]);
  expect(effects).toEqual(["none", "none", "start", "move", "drop"]);
  expect(state.phase).toBe("idle");
});

it("cancels when the pointer moves before the long press", () => {
  const { state, effects } = reduce([down, { type: "move", pointerId: 1, point: { x: 10, y: 30 }, time: 100 }]);
  expect(effects).toEqual(["none", "cancel"]);
  expect(state.phase).toBe("idle");
});

it("treats a short press as a tap", () => {
  const { effects } = reduce([down, { type: "up", pointerId: 1, time: 100 }]);
  expect(effects).toEqual(["none", "none"]);
});

it("ignores a second pointer and a cancel", () => {
  const pending = reduce([down, { type: "move", pointerId: 2, point: { x: 0, y: 0 }, time: 10 }]);
  expect(pending.state.phase).toBe("pending");
  const cancelled = reduce([down, { type: "cancel", pointerId: 1 }]);
  expect(cancelled.effects[1]).toBe("cancel");
});

it("scrolls toward the nearer edge", () => {
  expect(touchDragScroll(10, 0, 400)).toBeLessThan(0);
  expect(touchDragScroll(200, 0, 400)).toBe(0);
  expect(touchDragScroll(390, 0, 400)).toBeGreaterThan(0);
});

function blocksOf(content: JSONContent) {
  const editor = createEditor(content, createEditorExtensions());
  const blocks: { node: typeof editor.state.doc; pos: number; end: number }[] = [];
  editor.state.doc.forEach((node, offset) => blocks.push({ node, pos: offset, end: offset + node.nodeSize }));
  return { editor, blocks };
}

it("moves a block in one undo step and refuses a locked editor", () => {
  const { editor, blocks } = blocksOf(doc(p(text("Alpha")), p(text("Beta"))));
  const beta = blocks[1];
  expect(beta).toBeTruthy();
  expect(moveTopLevelBlocks(editor, [beta!], 0)).toBe(true);
  expect(editor.state.selection.empty).toBe(true);
  expect(editor.state.doc.content.content.map((node) => node.textContent)).toEqual(["Beta", "Alpha"]);
  editor.commands.undo();
  expect(editor.state.doc.content.content.map((node) => node.textContent)).toEqual(["Alpha", "Beta"]);
  editor.commands.lockEditor("test");
  const again = editor.state.doc;
  const next: typeof blocks = [];
  again.forEach((node, offset) => next.push({ node, pos: offset, end: offset + node.nodeSize }));
  expect(moveTopLevelBlocks(editor, [next[0]!], again.content.size)).toBe(false);
  editor.setEditable(false);
  editor.commands.unlockEditor("test");
  expect(moveTopLevelBlocks(editor, [next[0]!], again.content.size)).toBe(false);
});

it("moves the whole selection when the handle's block is in it", () => {
  const { editor, blocks } = blocksOf(doc(p(text("Alpha")), p(text("Beta")), p(text("Gamma"))));
  const last = blocks[2];
  expect(last).toBeTruthy();
  editor.view.dispatch(editor.state.tr.setSelection(blockSelection(editor.state.doc, blocks[0]!.pos, blocks[1]!.end)));
  expect(blocksToDrag(editor, blocks[1]!).map((block) => block.node.textContent)).toEqual(["Alpha", "Beta"]);
  expect(moveTopLevelBlocks(editor, blocksToDrag(editor, blocks[1]!), last!.end)).toBe(true);
  expect(editor.state.selection.empty).toBe(true);
  expect(editor.state.doc.content.content.map((node) => node.textContent)).toEqual(["Gamma", "Alpha", "Beta"]);
});

it("places the drop before or after the block under the pointer", () => {
  const { editor, blocks } = blocksOf(doc(p(text("Alpha")), p(text("Beta"))));
  const element = document.createElement("div");
  element.getBoundingClientRect = () => new DOMRect(0, 40, 100, 20);
  viBounding(editor.view.dom, new DOMRect(0, 0, 200, 100));
  editor.view.posAtCoords = () => ({ pos: blocks[1]!.pos + 1, inside: blocks[1]!.pos + 1 });
  const previous = document.createElement("div");
  viBounding(previous, new DOMRect(0, 0, 100, 20));
  editor.view.nodeDOM = (pos) => pos === 0 ? previous : element;
  const elsewhere = { start: 100, end: 120 };
  expect(dropBoundary(editor.view, 45, elsewhere)).toBe(blocks[1]!.pos);
  expect(dropBoundary(editor.view, 55, elsewhere)).toBe(blocks[1]!.end);
  expect(dropBoundary(editor.view, 45, { start: blocks[1]!.pos, end: blocks[1]!.end })).toBeNull();
  editor.view.posAtCoords = () => ({ pos: blocks[1]!.pos, inside: -1 });
  expect(dropBoundary(editor.view, 30, elsewhere)).toBe(blocks[1]!.pos);
  expect(boundaryClientY(editor.view, 0)).toBe(0);
  expect(boundaryClientY(editor.view, blocks[1]!.pos)).toBe(30);
  expect(boundaryClientY(editor.view, blocks[1]!.end)).toBe(60);
});

function viBounding(node: Element, rect: DOMRect) {
  node.getBoundingClientRect = () => rect;
}
