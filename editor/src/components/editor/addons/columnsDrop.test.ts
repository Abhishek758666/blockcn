import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { removeEmptyColumnOnBackspace, sideDropTransaction, type SideDropTarget } from "@/components/editor/addons/columnsDrop";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { createEditor } from "@/test/editor";

const para = (value = ""): JSONContent =>
  value ? { type: "paragraph", content: [{ type: "text", text: value }] } : { type: "paragraph" };
const column = (width: number, ...blocks: JSONContent[]): JSONContent => ({ type: "column", attrs: { width }, content: blocks });
const columns = (...cols: JSONContent[]): JSONContent => ({ type: "columns", content: cols });
const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });
const LIMITS = { min: 2, max: 5 };

const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function headless(content: JSONContent) {
  const editor = createEditor(content, [...editorExtensions, ...columnsExtensions]);
  editors.push(editor);
  return editor;
}

/**
 * The document as nested text: columns become arrays of each column's paragraphs.
 * The empty paragraph the editor keeps after a trailing columns block is left out.
 */
function shape(editor: Editor): unknown[] {
  const text = (node: JSONContent): string => node.content?.map((child) => child.text ?? text(child)).join("") ?? "";
  const blocks = ((editor.getJSON() as JSONContent).content ?? []).map((node) =>
    node.type === "columns" ? (node.content ?? []).map((col) => (col.content ?? []).map(text)) : text(node),
  );
  return blocks.at(-1) === "" ? blocks.slice(0, -1) : blocks;
}

const widths = (editor: Editor) =>
  ((editor.getJSON() as JSONContent).content ?? []).filter((n) => n.type === "columns").map((n) => (n.content ?? []).map((c) => c.attrs?.width));

/** Position of the top-level block at `index`, or of column `col` inside it. */
function posOf(editor: Editor, index: number, col?: number): number {
  let pos = 0;
  for (let i = 0; i < index; i += 1) pos += editor.state.doc.child(i).nodeSize;
  if (col == null) return pos;
  const row = editor.state.doc.child(index);
  pos += 1;
  for (let i = 0; i < col; i += 1) pos += row.child(i).nodeSize;
  return pos;
}

/** Drops the top-level block at `source` (or a range) beside `target`, as one transaction. */
function drop(editor: Editor, from: number, to: number, target: SideDropTarget): boolean {
  const tr = sideDropTransaction(editor.state, from, to, target, LIMITS);
  if (!tr) return false;
  editor.view.dispatch(tr);
  return true;
}

const blockRange = (editor: Editor, index: number) => {
  const from = posOf(editor, index);
  return [from, from + editor.state.doc.child(index).nodeSize] as const;
};

describe("dropping a block beside another", () => {
  it("puts two top-level blocks side by side, and one undo puts them back", () => {
    const editor = headless(doc(para("A"), para("B"), para("C")));
    const [from, to] = blockRange(editor, 2);
    expect(drop(editor, from, to, { kind: "block", pos: posOf(editor, 0), side: "after" })).toBe(true);
    expect(shape(editor)).toEqual([[["A"], ["C"]], "B"]);
    expect(widths(editor)).toEqual([[50, 50]]);
    editor.commands.undo();
    expect(shape(editor)).toEqual(["A", "B", "C"]);
  });

  it("puts the dragged block first on the start side", () => {
    const editor = headless(doc(para("A"), para("B")));
    const [from, to] = blockRange(editor, 1);
    expect(drop(editor, from, to, { kind: "block", pos: posOf(editor, 0), side: "before" })).toBe(true);
    expect(shape(editor)).toEqual([[["B"], ["A"]]]);
  });

  it("refuses to drop a block beside itself", () => {
    const editor = headless(doc(para("A"), para("B")));
    const [from, to] = blockRange(editor, 0);
    expect(drop(editor, from, to, { kind: "block", pos: posOf(editor, 0), side: "after" })).toBe(false);
  });

  it("refuses to drop a columns block beside a block, so columns never nest", () => {
    const editor = headless(doc(para("A"), columns(column(50, para("x")), column(50, para("y")))));
    const [from, to] = blockRange(editor, 1);
    expect(drop(editor, from, to, { kind: "block", pos: posOf(editor, 0), side: "after" })).toBe(false);
  });
});

describe("dropping beside a column", () => {
  it("adds a column next to it and evens the widths out", () => {
    const editor = headless(doc(columns(column(60, para("a")), column(40, para("b"))), para("C")));
    const [from, to] = blockRange(editor, 1);
    expect(drop(editor, from, to, { kind: "column", pos: posOf(editor, 0, 0), side: "after" })).toBe(true);
    expect(shape(editor)).toEqual([[["a"], ["C"], ["b"]]]);
    expect(widths(editor)).toEqual([[34, 33, 33]]);
  });

  it("splits a block out of a column into a new column beside it", () => {
    const editor = headless(doc(columns(column(50, para("a1"), para("a2")), column(50, para("b")))));
    const a2 = posOf(editor, 0, 0) + 1 + editor.state.doc.child(0).child(0).child(0).nodeSize;
    const end = a2 + editor.state.doc.child(0).child(0).child(1).nodeSize;
    expect(drop(editor, a2, end, { kind: "column", pos: posOf(editor, 0, 0), side: "after" })).toBe(true);
    expect(shape(editor)).toEqual([[["a1"], ["a2"], ["b"]]]);
  });

  it("moves a whole column to the other side, keeping the count", () => {
    const editor = headless(doc(columns(column(50, para("a")), column(50, para("b")))));
    const first = posOf(editor, 0, 0);
    const node = editor.state.doc.child(0).child(0);
    expect(
      drop(editor, first + 1, first + node.nodeSize - 1, { kind: "column", pos: posOf(editor, 0, 1), side: "after" }),
    ).toBe(true);
    expect(shape(editor)).toEqual([[["b"], ["a"]]]);
  });

  it("refuses a sixth column", () => {
    const five = [1, 2, 3, 4, 5].map((n) => column(20, para(String(n))));
    const editor = headless(doc(columns(...five), para("X")));
    const [from, to] = blockRange(editor, 1);
    expect(drop(editor, from, to, { kind: "column", pos: posOf(editor, 0, 4), side: "after" })).toBe(false);
  });

  it("removes the column the dragged blocks filled, and unwraps a lone column", () => {
    const editor = headless(doc(columns(column(50, para("a")), column(50, para("b"))), para("C")));
    const first = posOf(editor, 0, 0);
    const node = editor.state.doc.child(0).child(0);
    // Drag "a" (all of the first column) beside "C": the old row is left with one column.
    expect(drop(editor, first + 1, first + node.nodeSize - 1, { kind: "block", pos: posOf(editor, 1), side: "before" })).toBe(
      true,
    );
    expect(shape(editor)).toEqual(["b", [["a"], ["C"]]]);
    editor.commands.undo();
    expect(shape(editor)).toEqual([[["a"], ["b"]], "C"]);
  });
});

describe("Backspace in an empty column", () => {
  it("removes the column and puts the caret at the end of the previous one", () => {
    const editor = headless(doc(columns(column(34, para("a")), column(33, para("b")), column(33, para()))));
    editor.commands.setTextSelection(posOf(editor, 0, 2) + 2);
    expect(removeEmptyColumnOnBackspace(editor, LIMITS)).toBe(true);
    expect(shape(editor)).toEqual([[["a"], ["b"]]]);
    expect(widths(editor)[0]?.reduce((sum, width) => (sum as number) + (width as number), 0)).toBe(100);
    expect(editor.state.selection.$from.parent.textContent).toBe("b");
    expect(editor.state.selection.$from.parentOffset).toBe(1);
  });

  it("unwraps the last remaining column", () => {
    const editor = headless(doc(columns(column(50, para()), column(50, para("b")))));
    editor.commands.setTextSelection(posOf(editor, 0, 0) + 2);
    expect(removeEmptyColumnOnBackspace(editor, LIMITS)).toBe(true);
    expect(shape(editor)).toEqual(["b"]);
  });

  it("leaves a column with text alone", () => {
    const editor = headless(doc(columns(column(50, para("a")), column(50, para("b")))));
    editor.commands.setTextSelection(posOf(editor, 0, 1) + 2);
    expect(removeEmptyColumnOnBackspace(editor, LIMITS)).toBe(false);
  });
});
