import type { Editor, JSONContent } from "@tiptap/core";
import { CellSelection } from "@tiptap/pm/tables";
import { afterEach, expect, it } from "vitest";
import { createEditor, doc, p, text } from "@/test/editor";

let editor: Editor;

afterEach(() => {
  editor?.destroy();
});

function cells(): number[] {
  const positions: number[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") positions.push(pos);
  });
  return positions;
}

function tableJson(): JSONContent {
  return (editor.getJSON() as JSONContent).content?.find((node) => node.type === "table") ?? {};
}

it("merges two cells, splits them, toggles headers, and sets a cell background", () => {
  editor = createEditor(doc(p(text("before"))));
  expect(editor.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: false })).toBe(true);
  const [first, second] = cells();
  expect(first).toBeTypeOf("number");
  expect(second).toBeTypeOf("number");
  editor.view.dispatch(
    editor.state.tr.setSelection(CellSelection.create(editor.state.doc, first!, second!)),
  );
  expect(editor.commands.mergeCells()).toBe(true);
  expect(cells()).toHaveLength(3);
  expect(editor.commands.splitCell()).toBe(true);
  expect(cells()).toHaveLength(4);

  expect(editor.commands.toggleHeaderRow()).toBe(true);
  expect(JSON.stringify(tableJson())).toContain("tableHeader");
  expect(editor.commands.toggleHeaderColumn()).toBe(true);

  editor.commands.setTextSelection(cells()[0]! + 1);
  expect(editor.commands.setCellAttribute("backgroundColor", "var(--blockcn-highlight-yellow)")).toBe(true);
  expect(JSON.stringify(tableJson())).toContain("var(--blockcn-highlight-yellow)");
  editor.commands.undo();
  expect(JSON.stringify(tableJson())).not.toContain("var(--blockcn-highlight-yellow)");
});
