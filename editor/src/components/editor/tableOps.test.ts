import { Editor, type JSONContent } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { closeHistory } from "@tiptap/pm/history";
import { CellSelection } from "@tiptap/pm/tables";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { serializeHtmlBody } from "@/lib/export/serialize";
import { createEditor, doc, p, text } from "@/test/editor";
import { clearTableLine, duplicateTableLine, isHeaderLine, resizedWidth, selectTableLine, type TableAxis } from "./tableOps";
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

describe("row and column grips", () => {
  function tablePos(): number {
    let found = -1;
    editor.state.doc.descendants((node, pos) => {
      if (found < 0 && node.type.name === "table") found = pos;
      return found < 0;
    });
    return found;
  }

  function run(op: typeof duplicateTableLine, axis: TableAxis, index: number): boolean {
    const tr = editor.state.tr;
    const ok = op(editor.state, tr, tablePos(), axis, index);
    if (ok) editor.view.dispatch(tr);
    return ok;
  }

  function cellTypes(): string[][] {
    const table = (editor.getJSON() as JSONContent).content?.find((node) => node.type === "table");
    return table?.content?.map((row) => (row.content ?? []).map((cell) => cell.type ?? "")) ?? [];
  }

  function setup() {
    editor = createEditor(doc(p(text("before"))));
    editor.commands.insertTable({ rows: 3, cols: 2, withHeaderRow: true });
    fill(["Name", "Qty", "pear", "10", "apple", "2"]);
    editor.view.dispatch(closeHistory(editor.state.tr));
  }

  it("selects a whole row or column", () => {
    setup();
    const tr = editor.state.tr;
    expect(selectTableLine(editor.state, tr, tablePos(), "column", 1)).toBe(true);
    editor.view.dispatch(tr);
    const selection = editor.state.selection as CellSelection;
    expect(selection).toBeInstanceOf(CellSelection);
    expect(selection.isColSelection()).toBe(true);
    expect(selection.isRowSelection()).toBe(false);
    const texts: string[] = [];
    selection.forEachCell((cell) => texts.push(cell.textContent));
    expect(texts).toEqual(["Qty", "10", "2"]);
    expect(selectTableLine(editor.state, editor.state.tr, tablePos(), "row", 3)).toBe(false);
  });

  it("duplicates a row below itself and undoes in one step", () => {
    setup();
    expect(run(duplicateTableLine, "row", 1)).toBe(true);
    expect(grid()).toEqual([["Name", "Qty"], ["pear", "10"], ["pear", "10"], ["apple", "2"]]);
    expect(editor.commands.undo()).toBe(true);
    expect(grid()).toEqual([["Name", "Qty"], ["pear", "10"], ["apple", "2"]]);
  });

  it("copies a header row as body cells", () => {
    setup();
    expect(isHeaderLine(editor.state.doc.nodeAt(tablePos())!, "row", 0)).toBe(true);
    expect(run(duplicateTableLine, "row", 0)).toBe(true);
    expect(grid()[1]).toEqual(["Name", "Qty"]);
    expect(cellTypes()[0]).toEqual(["tableHeader", "tableHeader"]);
    expect(cellTypes()[1]).toEqual(["tableCell", "tableCell"]);
  });

  it("duplicates a column after itself", () => {
    setup();
    expect(run(duplicateTableLine, "column", 0)).toBe(true);
    expect(grid()).toEqual([["Name", "Name", "Qty"], ["pear", "pear", "10"], ["apple", "apple", "2"]]);
  });

  it("clears a column and keeps its cells' colours", () => {
    setup();
    const tr = editor.state.tr;
    selectTableLine(editor.state, tr, tablePos(), "column", 1);
    editor.view.dispatch(tr);
    editor.commands.setCellAttribute("backgroundColor", "var(--blockcn-highlight-blue)");
    expect(run(clearTableLine, "column", 1)).toBe(true);
    expect(grid()).toEqual([["Name", ""], ["pear", ""], ["apple", ""]]);
    const table = editor.state.doc.nodeAt(tablePos())!;
    expect(table.child(1).child(1).attrs.backgroundColor).toBe("var(--blockcn-highlight-blue)");
  });

  it("refuses to duplicate or clear in a table with merged cells", () => {
    setup();
    const cells = cellPositions();
    const tr = editor.state.tr;
    tr.setSelection(CellSelection.create(editor.state.doc, cells[2]!, cells[3]!));
    editor.view.dispatch(tr);
    expect(editor.commands.mergeCells()).toBe(true);
    expect(run(duplicateTableLine, "row", 1)).toBe(false);
    expect(run(clearTableLine, "row", 1)).toBe(false);
  });

  it("stores and exports a cell's text and background colour", () => {
    setup();
    const tr = editor.state.tr;
    selectTableLine(editor.state, tr, tablePos(), "row", 1);
    editor.view.dispatch(tr);
    editor.commands.setCellAttribute("textColor", "var(--blockcn-text-red)");
    editor.commands.setCellAttribute("backgroundColor", "var(--blockcn-highlight-red)");
    expect(editor.getHTML()).toContain("background-color: var(--blockcn-highlight-red); color: var(--blockcn-text-red)");
    const html = serializeHtmlBody(editor.getJSON(), [], editor.schema);
    expect(html).toContain("background:#fdebec");
    expect(html).toContain("color:#d44c47");
  });
});
