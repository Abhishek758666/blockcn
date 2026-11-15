import { Editor, type JSONContent } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { closeHistory } from "@tiptap/pm/history";
import { CellSelection } from "@tiptap/pm/tables";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { serializeHtmlBody } from "@/lib/export/serialize";
import { createEditor, doc, p, text } from "@/test/editor";
import { resizedWidth } from "./tableOps";
import { tableExtensions } from "./tableExtensions";

let editor: Editor;

afterEach(() => {
  editor?.destroy();
});

function cellText(node: JSONContent | undefined): string {
  if (!node) return "";
  if (node.text) return node.text;
  return (node.content ?? []).map(cellText).join("");
}

function grid(): string[][] {
  const table = (editor.getJSON() as JSONContent).content?.find((node) => node.type === "table");
  return (
    table?.content?.map((row) => (row.content ?? []).map((cell) => cellText(cell))) ?? []
  );
}

function cellPositions(): number[] {
  const positions: number[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") positions.push(pos);
  });
  return positions;
}

function fill(values: string[]) {
  const positions = cellPositions().map((pos) => pos + 1);
  for (let index = values.length - 1; index >= 0; index -= 1) {
    const value = values[index];
    const at = positions[index];
    if (value && at != null) editor.commands.insertContentAt(at, value);
  }
}

describe("table upgrades", () => {
  it("sorts numbers and text, leaves the header, and undoes in one step", () => {
    editor = createEditor(doc(p(text("before"))));
    editor.commands.insertTable({ rows: 4, cols: 2, withHeaderRow: true });
    fill(["Name", "Qty", "pear", "10", "apple", "2", "plum", "3"]);
    editor.view.dispatch(closeHistory(editor.state.tr));
    editor.commands.setTextSelection(cellPositions()[1]! + 2);
    expect(editor.commands.sortTableColumn("asc")).toBe(true);
    expect(grid().map((row) => row[1])).toEqual(["Qty", "2", "3", "10"]);
    expect(grid().map((row) => row[0])).toEqual(["Name", "apple", "plum", "pear"]);
    expect(editor.commands.undo()).toBe(true);
    expect(grid().map((row) => row[1])).toEqual(["Qty", "10", "2", "3"]);

    editor.view.dispatch(closeHistory(editor.state.tr));
    editor.commands.setTextSelection(cellPositions()[0]! + 2);
    expect(editor.commands.sortTableColumn("asc")).toBe(true);
    expect(grid().map((row) => row[0])).toEqual(["Name", "apple", "pear", "plum"]);
  });

  it("moves a column and a row", () => {
    editor = createEditor(doc(p()));
    editor.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: false });
    fill(["A", "B", "C", "D"]);
    editor.view.dispatch(closeHistory(editor.state.tr));
    editor.commands.setTextSelection(cellPositions()[0]! + 2);
    expect(editor.commands.nudgeTableColumn(1)).toBe(true);
    expect(grid()).toEqual([
      ["B", "A"],
      ["D", "C"],
    ]);
    expect(editor.commands.undo()).toBe(true);
    expect(grid()[0]).toEqual(["A", "B"]);
    editor.view.dispatch(closeHistory(editor.state.tr));
    expect(editor.commands.nudgeTableRow(1)).toBe(true);
    expect(grid()).toEqual([
      ["C", "D"],
      ["A", "B"],
    ]);
  });

  it("refuses to sort a merged cell", () => {
    editor = createEditor(doc(p()));
    editor.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: false });
    const positions: number[] = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === "tableCell") positions.push(pos);
    });
    editor.view.dispatch(editor.state.tr.setSelection(CellSelection.create(editor.state.doc, positions[0]!, positions[1]!)));
    expect(editor.commands.mergeCells()).toBe(true);
    expect(editor.commands.sortTableColumn("asc")).toBe(false);
  });

  it("exports a column width", () => {
    const html = serializeHtmlBody(
      doc({
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              { type: "tableCell", attrs: { colspan: 1, rowspan: 1, colwidth: [180] }, content: [p(text("Wide"))] },
            ],
          },
        ],
      }),
    );
    expect(html).toContain("width:180px");
    expect(html).toContain("Wide");
  });

  it("grows a column toward the inline end", () => {
    expect(resizedWidth(100, 50, 70, "ltr")).toBe(120);
    expect(resizedWidth(100, 50, 30, "rtl")).toBe(120);
    expect(resizedWidth(40, 50, 80, "rtl", 25)).toBe(25);
  });

  it("keeps concurrent column widths from two editors", () => {
    const leftDoc = new Y.Doc();
    const rightDoc = new Y.Doc();
    const relay = (source: Y.Doc, target: Y.Doc) => {
      source.on("update", (update, origin) => {
        if (origin !== "remote") Y.applyUpdate(target, update, "remote");
      });
    };
    relay(leftDoc, rightDoc);
    relay(rightDoc, leftDoc);
    const extensions = (ydoc: Y.Doc) => [
      ...createEditorExtensions({ history: false }),
      ...tableExtensions,
      Collaboration.configure({ document: ydoc }),
    ];
    const left = new Editor({ extensions: extensions(leftDoc) });
    const right = new Editor({ extensions: extensions(rightDoc) });
    left.commands.insertTable({ rows: 1, cols: 2, withHeaderRow: false });
    const cells = (current: Editor) => {
      const found: { pos: number }[] = [];
      current.state.doc.descendants((node, pos) => {
        if (found.length > 0) return false;
        if (node.type.name !== "tableRow") return true;
        node.forEach((_cell, offset) => found.push({ pos: pos + 1 + offset }));
        return false;
      });
      return found;
    };
    const leftCells = cells(left);
    const rightCells = cells(right);
    left.view.dispatch(left.state.tr.setNodeMarkup(leftCells[0]!.pos, null, { colspan: 1, rowspan: 1, colwidth: [140] }));
    right.view.dispatch(right.state.tr.setNodeMarkup(rightCells[1]!.pos, null, { colspan: 1, rowspan: 1, colwidth: [220] }));
    const widths = (current: Editor) => {
      const values: unknown[] = [];
      current.state.doc.descendants((node) => {
        if (node.type.name === "tableCell") values.push(node.attrs.colwidth);
      });
      return values;
    };
    expect(widths(left)).toEqual([[140], [220]]);
    expect(widths(right)).toEqual([[140], [220]]);
    left.destroy();
    right.destroy();
  });
});

// Audit 2026-11-15 (FIX_PROGRESS "Round 7 audit", B1–B2).
describe("audit 2026-11-15: table ops", () => {
  it("B1 keeps the caret in the moved row so Move down can repeat", () => {
    editor = createEditor(doc(p(text("before")), p(text("after"))));
    editor.commands.setTextSelection(1);
    editor.commands.insertTable({ rows: 3, cols: 1, withHeaderRow: false });
    fill(["a", "b", "c"]);
    editor.commands.setTextSelection(cellPositions()[1]! + 2);
    expect(editor.commands.nudgeTableRow(1)).toBe(true);
    expect(grid().map((row) => row[0])).toEqual(["a", "c", "b"]);
    expect(editor.isActive("table")).toBe(true);
  });

  it("B2 sorts the first row when the table has a header column but no header row", () => {
    editor = createEditor(doc(p()));
    editor.commands.insertTable({ rows: 3, cols: 2, withHeaderRow: false });
    editor.commands.setTextSelection(cellPositions()[0]! + 2);
    editor.commands.toggleHeaderColumn();
    fill(["r1", "c", "r2", "a", "r3", "b"]);
    editor.commands.setTextSelection(cellPositions()[1]! + 2);
    expect(editor.commands.sortTableColumn("asc")).toBe(true);
    expect(grid().map((row) => row[1])).toEqual(["a", "b", "c"]);
  });
});
