import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { removeEmptyColumnOnBackspace } from "@/components/editor/addons/columnsDrop";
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
