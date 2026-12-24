import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { Fragment, Slice } from "@tiptap/pm/model";
import { afterEach, describe, expect, it } from "vitest";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { tableExtensions } from "@/components/editor/tableExtensions";
import { allowBlockDrop, refuseBlockDrop } from "@/editor-core/drag/blockDrop";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { createEditor, doc, p, text } from "@/test/editor";

const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function open(content: ReturnType<typeof doc>, extensions = createEditorExtensions()) {
  const editor = createEditor(content, extensions);
  editors.push(editor);
  return editor;
}

function sliceOf(editor: Editor, type: string) {
  const nodeType = editor.schema.nodes[type];
  if (!nodeType) throw new Error(type);
  const node =
    type === "paragraph"
      ? nodeType.create(null, editor.schema.text("moved"))
      : type === "columns"
        ? nodeType.create(null, [
            editor.schema.nodes.column!.create({ width: 50 }, [editor.schema.nodes.paragraph!.create()]),
            editor.schema.nodes.column!.create({ width: 50 }, [editor.schema.nodes.paragraph!.create()]),
          ])
        : type === "listItem" || type === "taskItem"
          ? nodeType.create(null, [editor.schema.nodes.paragraph!.create()])
          : nodeType.create();
  return new Slice(Fragment.from(node), 0, 0);
}

function posOf(editor: Editor, type: string) {
  let found = -1;
  editor.state.doc.descendants((node, pos) => {
    if (found >= 0) return false;
    if (node.type.name === type) {
      found = pos + 1;
      return false;
    }
  });
  return found;
}

describe("block drop policy", () => {
  it("clears a dropped divider without preventing later explicit selection", () => {
    const editor = open(doc(p(text("After"))));
    const tr = editor.state.tr.insert(0, editor.schema.nodes.horizontalRule!.create());
    editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, 0)).setMeta("uiEvent", "drop"));
    expect(editor.state.selection.empty).toBe(true);
    expect(editor.state.selection.$from.parent.textContent).toBe("After");
    editor.commands.setNodeSelection(0);
    expect(editor.state.selection).toBeInstanceOf(NodeSelection);
  });

  it("allows blocks to move between columns, toggles and callouts", () => {
    expect(allowBlockDrop("doc", "paragraph")).toBe(true);
    expect(allowBlockDrop("column", "paragraph")).toBe(true);
    expect(allowBlockDrop("toggle", "paragraph")).toBe(true);
    expect(allowBlockDrop("callout", "heading")).toBe(true);
    expect(allowBlockDrop("doc", "blockquote")).toBe(true);
    expect(allowBlockDrop("bulletList", "listItem")).toBe(true);
    expect(allowBlockDrop("columns", "column")).toBe(true);
  });

  it("refuses nested columns, list-item drops, and table cells", () => {
    expect(allowBlockDrop("column", "columns")).toBe(false);
    expect(allowBlockDrop("toggle", "columns")).toBe(false);
    expect(allowBlockDrop("doc", "column")).toBe(false);
    expect(allowBlockDrop("listItem", "paragraph")).toBe(false);
    expect(allowBlockDrop("taskItem", "paragraph")).toBe(false);
    expect(allowBlockDrop("tableCell", "paragraph")).toBe(false);
    expect(allowBlockDrop("tableHeader", "paragraph")).toBe(false);
    expect(allowBlockDrop("bulletList", "paragraph")).toBe(false);
    expect(allowBlockDrop("blockquote", "paragraph")).toBe(false);
    expect(allowBlockDrop("blockquote", "heading")).toBe(false);
    expect(allowBlockDrop("blockquote", "blockquote")).toBe(false);
  });

  it("refuses a columns drop inside a column, and an allowed move is one undo step", () => {
    const columns = open(
      doc({
        type: "columns",
        content: [
          { type: "column", attrs: { width: 50 }, content: [p(text("Left"))] },
          { type: "column", attrs: { width: 50 }, content: [p(text("Right"))] },
        ],
      }),
      [...createEditorExtensions(), ...columnsExtensions],
    );
    const inside = posOf(columns, "column");
    expect(refuseBlockDrop(columns.state.doc, inside, sliceOf(columns, "columns"))).toBe(true);
    expect(refuseBlockDrop(columns.state.doc, inside, sliceOf(columns, "paragraph"))).toBe(false);

    const editor = open(doc(p(text("A")), p(text("B"))));
    const node = editor.state.doc.child(0);
    const tr = editor.state.tr.delete(0, node.nodeSize);
    tr.insert(tr.doc.content.size, node);
    editor.view.dispatch(tr);
    expect(editor.state.doc.textContent).toBe("BA");
    editor.commands.undo();
    expect(editor.state.doc.textContent).toBe("AB");
  });

  it("refuses a drop into a quote", () => {
    const editor = open(doc(p(text("before")), { type: "blockquote", content: [p(text("quoted"))] }));
    expect(refuseBlockDrop(editor.state.doc, posOf(editor, "blockquote"), sliceOf(editor, "paragraph"))).toBe(true);
    expect(refuseBlockDrop(editor.state.doc, posOf(editor, "blockquote"), sliceOf(editor, "heading"))).toBe(true);
    expect(refuseBlockDrop(editor.state.doc, 1, sliceOf(editor, "paragraph"))).toBe(false);
  });

  it("refuses a drop into a table cell", () => {
    const editor = open(
      doc({
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [{ type: "tableCell", content: [p(text("Cell"))] }],
          },
        ],
      }),
      [...createEditorExtensions(), ...tableExtensions],
    );
    expect(refuseBlockDrop(editor.state.doc, posOf(editor, "tableCell"), sliceOf(editor, "paragraph"))).toBe(true);
    expect(refuseBlockDrop(editor.state.doc, 1, sliceOf(editor, "paragraph"), "tableCell")).toBe(true);
  });
});

// Audit 2026-11-15 round 3 (FIX_PROGRESS "Round 9 audit", N1). Fixed; kept as regression tests.
describe("audit round 3: drop guard", () => {
  it("N1 lets a plain text drag drop into another paragraph", () => {
    const editor = open(doc(p(text("hello")), p(text("world"))));
    expect(refuseBlockDrop(editor.state.doc, 10, editor.state.doc.slice(1, 6))).toBe(false);
  });

  it("N1 lets text dragged with its paragraph (an open slice) drop", () => {
    const editor = open(doc(p(text("hello")), p(text("world"))));
    const dragged = editor.state.doc.slice(1, 6, true);
    expect(dragged.openStart).toBeGreaterThan(0);
    expect(refuseBlockDrop(editor.state.doc, 10, dragged)).toBe(false);
  });
});
