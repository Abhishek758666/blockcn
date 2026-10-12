const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
// jsdom has no PointerEvent, so fireEvent.pointer* would drop clientX/pointerId.
if (typeof window.PointerEvent === "undefined") {
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
    }
  }
  window.PointerEvent = PointerEventPolyfill as unknown as typeof PointerEvent;
}
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { Editor as CoreEditor, type Editor, type JSONContent } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { addColumn, columnsExtensions, COLUMNS_TURN_INTO, evenWidths, removeLastColumn } from "@/components/editor/addons/columns";
import { createEditorExtensions, editorExtensions } from "@/editor-core/schema/extensions";
import { createEditor } from "@/test/editor";

const extensions = [...editorExtensions, ...columnsExtensions];
const para = (value: string): JSONContent => ({ type: "paragraph", content: [{ type: "text", text: value }] });
const column = (value: string, width = 50): JSONContent => ({ type: "column", attrs: { width }, content: [para(value)] });
const columns = (...cols: JSONContent[]): JSONContent => ({ type: "columns", content: cols });
const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });

const editors: Editor[] = [];
afterEach(() => {
  cleanup();
  for (const editor of editors.splice(0)) editor.destroy();
});
function headless(content: JSONContent) {
  const editor = createEditor(content, extensions);
  editors.push(editor);
  return editor;
}
const json = (editor: Editor) => editor.getJSON() as JSONContent;
const widths = (editor: Editor) =>
  (json(editor).content ?? []).filter((n) => n.type === "columns").map((n) => (n.content ?? []).map((c) => c.attrs?.width));

describe("C8: columns layout constraints", () => {
  it("the schema only allows 2-4 columns", () => {
    const editor = headless(doc(para("x")));
    const { schema } = editor;
    const col = () => schema.nodes.column.create({ width: 50 }, schema.nodes.paragraph.create());
    expect(() => schema.nodes.columns.createChecked({}, [col()])).toThrow();
    expect(() => schema.nodes.columns.createChecked({}, [col(), col(), col(), col(), col()])).toThrow();
    expect(() => schema.nodes.columns.createChecked({}, [col(), col(), col(), col()])).not.toThrow();
  });

  it("unwraps a lone column and folds a fifth into the fourth when content is loaded", () => {
    const editor = headless(doc(para("start")));
    editor.commands.setContent(
      doc(
        columns(column("only", 100)),
        columns(column("a", 20), column("b", 20), column("c", 20), column("d", 20), column("e", 20)),
      ),
    );
    const blocks = json(editor).content ?? [];
    expect(blocks[0]).toEqual(expect.objectContaining({ type: "paragraph" }));
    expect(blocks[0].content?.[0].text).toBe("only");
    expect(blocks[1].type).toBe("columns");
    expect(blocks[1].content).toHaveLength(4);
    expect(blocks[1].content?.[3].content?.map((block) => block.content?.[0].text)).toEqual(["d", "e"]);
    expect((widths(editor)[0] as number[]).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("repairs widths that don't sum to 100", () => {
    const editor = headless(doc(para("start")));
    editor.commands.setContent(doc(columns(column("a", 10), column("b", 10), column("c", 10))));
    expect((widths(editor)[0] as number[]).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("Turn into → Columns does not nest columns", () => {
    const editor = headless(doc(columns(column("a"), column("b"))));
    editor.commands.setTextSelection(3);
    const item = COLUMNS_TURN_INTO[0];
    const block = { node: editor.state.doc.firstChild!, pos: 0, end: editor.state.doc.firstChild!.nodeSize };
    expect(item.isActive(editor)).toBe(true);
    expect(item.canApply?.(editor, block)).toBe(false);
    item.apply(editor, block);
    let nested = false;
    editor.state.doc.descendants((node, _pos, parent) => {
      if (node.type.name === "columns" && parent?.type.name !== "doc") nested = true;
    });
    expect(nested).toBe(false);
  });
});

describe("C7: add/remove column is one transaction", () => {
  it("evenWidths always sums to 100", () => {
    for (const n of [2, 3, 4]) expect(evenWidths(n).reduce((a, b) => a + b, 0)).toBe(100);
    expect(evenWidths(3)).toEqual([34, 33, 33]);
  });

  it("adding a column is one undo step that restores count and widths", () => {
    const editor = headless(doc(columns(column("a", 70), column("b", 30)), para("after")));
    let docChanges = 0;
    editor.on("transaction", ({ transaction }) => {
      if (transaction.docChanged) docChanges += 1;
    });
    expect(addColumn(editor, 0)).toBe(true);
    expect(docChanges).toBe(1);
    expect(widths(editor)[0]).toEqual([34, 33, 33]);
    editor.commands.undo();
    expect(widths(editor)[0]).toEqual([70, 30]);
  });

  it("removing a column is one undo step and refuses to go below two", () => {
    const editor = headless(doc(columns(column("a", 34), column("b", 33), column("c", 33))));
    expect(removeLastColumn(editor, 0)).toBe(true);
    expect(widths(editor)[0]).toEqual([50, 50]);
    expect(removeLastColumn(editor, 0)).toBe(false);
    editor.commands.undo();
    expect(widths(editor)[0]).toEqual([34, 33, 33]);
  });

  it("refuses a fifth column", () => {
    const editor = headless(doc(columns(column("a", 25), column("b", 25), column("c", 25), column("d", 25))));
    expect(addColumn(editor, 0)).toBe(false);
    expect(widths(editor)[0]).toHaveLength(4);
  });
});

function Harness({ content, editable = true, collab, onEditor }: {
  content: JSONContent;
  editable?: boolean;
  collab?: Y.Doc;
  onEditor: (editor: Editor) => void;
}) {
  const editor = useEditor({
    extensions: collab
      ? [...createEditorExtensions({ history: false }), ...columnsExtensions, Collaboration.configure({ document: collab })]
      : extensions,
    content: collab ? undefined : content,
    editable,
  });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return editor ? <EditorContent editor={editor} /> : null;
}

async function mount(props: Omit<Parameters<typeof Harness>[0], "onEditor">) {
  let editor!: Editor;
  const view = render(<Harness {...props} onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(view.container.querySelector(".columns")).not.toBeNull());
  return { editor, container: view.container };
}

describe("C5: read-only and locked editors", () => {
  it("hides the toolbar and resize handle when not editable, and shows them when editable again", async () => {
    const { editor, container } = await mount({ content: doc(columns(column("a"), column("b"))), editable: false });
    expect(container.querySelector(".columns-toolbar")).toBeNull();
    expect(container.querySelector(".column-resize")).toBeNull();
    act(() => editor.setEditable(true));
    await waitFor(() => expect(container.querySelector(".columns-toolbar")).not.toBeNull());
    expect(container.querySelector(".column-resize")).not.toBeNull();
  });

  it("hides them while EditorLock is active", async () => {
    const { editor, container } = await mount({ content: doc(columns(column("a"), column("b"))) });
    expect(container.querySelector(".columns-toolbar")).not.toBeNull();
    act(() => {
      editor.commands.lockEditor("ai");
    });
    await waitFor(() => expect(container.querySelector(".columns-toolbar")).toBeNull());
    expect(container.querySelector(".column-resize")).toBeNull();
  });
});

describe("C6: resizing commits once", () => {
  it("a drag with many pointer moves is one doc change and one undo step", async () => {
    const { editor, container } = await mount({ content: doc(columns(column("a"), column("b")), para("x")) });
    const handle = container.querySelector<HTMLElement>(".column-resize")!;
    let docChanges = 0;
    editor.on("transaction", ({ transaction }) => {
      if (transaction.docChanged) docChanges += 1;
    });
    fireEvent.pointerDown(handle, { clientX: 0, pointerId: 1 });
    for (let x = 1; x <= 10; x += 1) fireEvent.pointerMove(handle, { clientX: x * 0.02, pointerId: 1 });
    expect(docChanges).toBe(0);
    fireEvent.pointerUp(handle, { clientX: 0.2, pointerId: 1 });
    expect(docChanges).toBe(1);
    const after = widths(editor)[0] as number[];
    expect(after).not.toEqual([50, 50]);
    expect(after[0] + after[1]).toBe(100);
    editor.commands.undo();
    expect(widths(editor)[0]).toEqual([50, 50]);
  });

  it("the keyboard resizes too (separator with arrow keys)", async () => {
    const { editor, container } = await mount({ content: doc(columns(column("a"), column("b"))) });
    const handle = container.querySelector<HTMLElement>(".column-resize")!;
    expect(handle.getAttribute("role")).toBe("separator");
    expect(handle.getAttribute("aria-valuenow")).toBe("50");
    fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(widths(editor)[0]).toEqual([55, 45]);
    fireEvent.keyDown(handle, { key: "ArrowLeft" });
    expect(widths(editor)[0]).toEqual([50, 50]);
  });

  it("with collaboration, a drag sends one Yjs update", async () => {
    const ydoc = new Y.Doc();
    const seed = new CoreEditor({
      extensions: [...createEditorExtensions({ history: false }), ...columnsExtensions, Collaboration.configure({ document: ydoc })],
    });
    seed.commands.setContent(doc(columns(column("a"), column("b"))));
    seed.destroy();
    const { container } = await mount({ content: doc(), collab: ydoc });
    const handle = container.querySelector<HTMLElement>(".column-resize")!;
    let updates = 0;
    ydoc.on("update", () => (updates += 1));
    fireEvent.pointerDown(handle, { clientX: 0, pointerId: 1 });
    for (let x = 1; x <= 10; x += 1) fireEvent.pointerMove(handle, { clientX: x * 0.02, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientX: 0.2, pointerId: 1 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(updates).toBe(1);
  });
});
