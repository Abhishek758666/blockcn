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
import { Editor as CoreEditor, Extension, type Editor, type JSONContent } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { EditorContent, useEditor } from "@tiptap/react";
import { EditorState, type Transaction } from "@tiptap/pm/state";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import {
  addColumn,
  columnsExtensions,
  createColumnsExtensions,
  COLUMNS_SLASH_CATEGORY,
  COLUMNS_TURN_INTO,
  evenWidths,
  isLayoutRepairLeader,
  removeLastColumn,
} from "@/components/editor/addons/columns";
import { availableSlashCategories } from "@/editor-core/slash/items";
import { normalizeColumns, normalizeWidths } from "@/components/editor/addons/columnsRepair";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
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

/** Sets both widths to 30, as a change from Yjs (`meta`) or a local one (no meta). */
function setBadWidths(editor: Editor, meta?: Record<string, unknown>) {
  const tr = editor.state.tr.setNodeAttribute(1, "width", 30);
  tr.setNodeAttribute(1 + tr.doc.nodeAt(1)!.nodeSize, "width", 30);
  if (meta) tr.setMeta("y-sync$", meta);
  editor.view.dispatch(tr);
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

describe("C8: columns layout constraints", () => {
  it("the schema only allows 2-5 columns", () => {
    const editor = headless(doc(para("x")));
    const { schema } = editor;
    const col = () => schema.nodes.column.create({ width: 50 }, schema.nodes.paragraph.create());
    expect(() => schema.nodes.columns.createChecked({}, [col()])).toThrow();
    expect(() => schema.nodes.columns.createChecked({}, [col(), col(), col(), col(), col(), col()])).toThrow();
    expect(() => schema.nodes.columns.createChecked({}, [col(), col(), col(), col(), col()])).not.toThrow();
  });

  it("unwraps a lone column and folds a sixth into the fifth when content is loaded", () => {
    const editor = headless(doc(para("start")));
    editor.commands.setContent(
      doc(
        columns(column("only", 100)),
        columns(column("a", 20), column("b", 20), column("c", 20), column("d", 20), column("e", 10), column("f", 10)),
      ),
    );
    const blocks = json(editor).content ?? [];
    expect(blocks[0]).toEqual(expect.objectContaining({ type: "paragraph" }));
    expect(blocks[0].content?.[0].text).toBe("only");
    expect(blocks[1].type).toBe("columns");
    expect(blocks[1].content).toHaveLength(5);
    expect(blocks[1].content?.[4].content?.map((block) => block.content?.[0].text)).toEqual(["e", "f"]);
    expect((widths(editor)[0] as number[]).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("repairs widths that don't sum to 100", () => {
    const editor = headless(doc(para("start")));
    editor.commands.setContent(doc(columns(column("a", 10), column("b", 10), column("c", 10))));
    expect((widths(editor)[0] as number[]).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("L13 tiny widths beside a wide one stay at least 1 and still sum to 100", () => {
    const fixed = normalizeWidths([0.1, 0.1, 0.1, 0.1, 100]);
    expect(fixed.every((width) => width >= 1)).toBe(true);
    expect(fixed.reduce((a, b) => a + b, 0)).toBe(100);
    expect(fixed[4]).toBe(96);
    // Ordinary inputs keep their previous result, so stored layouts do not shift.
    expect(normalizeWidths([30, 50])).toEqual([37, 63]);
    expect(normalizeWidths([10, 10, 10])).toEqual([34, 33, 33]);
  });

  it("L10 repairing widths keeps the caret where it was", () => {
    const editor = headless(doc(columns(column("left"), column("right text"))));
    let caret = -1;
    editor.state.doc.descendants((node, pos) => {
      if (node.isText && node.text === "right text") caret = pos + "right".length;
    });
    editor.commands.setTextSelection(caret);
    // Widths 30 + 50 = 80: the layout repair rescales them in the same tick.
    editor.view.dispatch(editor.state.tr.setNodeAttribute(1, "width", 30));
    expect(widths(editor)[0]).toEqual([37, 63]);
    expect(editor.state.selection.from).toBe(caret);
    expect(editor.state.doc.textBetween(caret - "right".length, caret)).toBe("right");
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
    for (const n of [2, 3, 4, 5]) expect(evenWidths(n).reduce((a, b) => a + b, 0)).toBe(100);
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

  it("refuses a sixth column", () => {
    const editor = headless(doc(columns(column("a", 20), column("b", 20), column("c", 20), column("d", 20), column("e", 20))));
    expect(addColumn(editor, 0)).toBe(false);
    expect(widths(editor)[0]).toHaveLength(5);
  });
});

function Harness({ content, editable = true, collab, kit, onEditor }: {
  content: JSONContent;
  editable?: boolean;
  collab?: Y.Doc;
  kit?: typeof extensions;
  onEditor: (editor: Editor) => void;
}) {
  const editor = useEditor({
    extensions: collab
      ? [...createEditorExtensions({ history: false }), ...columnsExtensions, Collaboration.configure({ document: collab })]
      : (kit ?? extensions),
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
  it("hides the resize handle when not editable, and shows it when editable again", async () => {
    const { editor, container } = await mount({ content: doc(columns(column("a"), column("b"))), editable: false });
    expect(container.querySelector(".column-resize")).toBeNull();
    act(() => editor.setEditable(true));
    await waitFor(() => expect(container.querySelector(".column-resize")).not.toBeNull());
  });

  it("has no menu or toolbar of its own, as in Notion", async () => {
    const { container } = await mount({ content: doc(columns(column("a"), column("b"))) });
    expect(container.querySelector(".columns-toolbar")).toBeNull();
    expect(container.querySelector("[aria-label='Columns menu']")).toBeNull();
  });

  it("hides them while EditorLock is active", async () => {
    const { editor, container } = await mount({ content: doc(columns(column("a"), column("b"))) });
    expect(container.querySelector(".column-resize")).not.toBeNull();
    act(() => {
      editor.commands.lockEditor("ai");
    });
    await waitFor(() => expect(container.querySelector(".column-resize")).toBeNull());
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

describe("R11: columns under concurrent edits", () => {
  it("a drag commits to the columns' current position, even if the document shifted meanwhile", async () => {
    const { editor, container } = await mount({ content: doc(columns(column("a"), column("b")), para("x")) });
    const handle = container.querySelector<HTMLElement>(".column-resize")!;
    fireEvent.pointerDown(handle, { clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 0.2, pointerId: 1 });
    // Someone inserts a block above the columns before the drag ends.
    act(() => {
      editor.view.dispatch(editor.state.tr.insert(0, editor.schema.nodes.paragraph.create(null, editor.schema.text("above"))));
    });
    fireEvent.pointerUp(handle, { clientX: 0.2, pointerId: 1 });
    const content = json(editor).content!;
    expect(content.map((node) => node.type)).toEqual(["paragraph", "columns", "paragraph"]);
    expect(content[0].attrs?.width).toBeUndefined();
    const after = widths(editor)[0] as number[];
    expect(after).not.toEqual([50, 50]);
    expect(after[0] + after[1]).toBe(100);
  });

  /** A collaborative editor whose awareness lists one other client, with a lower or higher clientID. */
  function collaborative(otherIsLower: boolean) {
    const document = new Y.Doc();
    const other = otherIsLower ? document.clientID - 1 : document.clientID + 1;
    const eligible = { blockcnRepair: { eligible: true } };
    const awareness = {
      getStates: () => new Map([[document.clientID, eligible], [other, eligible]]),
      on() {},
      off() {},
    };
    const editor = new CoreEditor({
      extensions: [
        ...createEditorExtensions({ history: false }),
        ...columnsExtensions,
        Collaboration.configure({ document, provider: { awareness } }),
      ],
    });
    editors.push(editor);
    editor.commands.setContent(doc(columns(column("a"), column("b")), para("x")));
    return editor;
  }

  it("structural repairs of collaborators' changes run on one client only (lowest clientID)", async () => {
    const leader = collaborative(false);
    const follower = collaborative(true);
    expect(isLayoutRepairLeader(leader)).toBe(true);
    expect(isLayoutRepairLeader(follower)).toBe(false);

    for (const editor of [leader, follower]) {
      const repairs: Transaction[] = [];
      editor.on("transaction", ({ transaction }) => {
        if (transaction.docChanged && !transaction.getMeta("y-sync$")) repairs.push(transaction);
      });
      setBadWidths(editor, { isChangeOrigin: true, isUndoRedoOperation: false });
      // Never inside y-sync's own transaction, which wouldn't write it to the shared doc.
      expect(widths(editor)).toEqual([[30, 30]]);
      await tick();
      if (editor === leader) {
        expect(widths(editor)).toEqual([[50, 50]]);
        expect(repairs).toHaveLength(1);
        expect(repairs[0].getMeta("addToHistory")).toBe(false);
      } else {
        expect(widths(editor)).toEqual([[30, 30]]);
        expect(repairs).toHaveLength(0);
      }
    }
  });

  it("this client's own changes are repaired right away, and its Yjs undo/redo afterwards, leader or not", async () => {
    const editor = collaborative(true);
    expect(isLayoutRepairLeader(editor)).toBe(false);
    setBadWidths(editor);
    expect(widths(editor)).toEqual([[50, 50]]);
    setBadWidths(editor, { isChangeOrigin: true, isUndoRedoOperation: true });
    expect(widths(editor)).toEqual([[30, 30]]);
    await tick();
    expect(widths(editor)).toEqual([[50, 50]]);
  });

  it("the slash menu lists each column count, and hides them inside a column", () => {
    const editor = headless(doc(columns(column("a"), column("b")), para("x")));
    const countItems = COLUMNS_SLASH_CATEGORY.items.filter((item) => item.id.startsWith("columns-"));
    expect(countItems.map((item) => item.label)).toEqual(["2 columns", "3 columns", "4 columns", "5 columns"]);
    editor.commands.setTextSelection(4);
    expect(editor.state.selection.$from.node(2).type.name).toBe("column");
    for (const item of countItems) expect(item.isAvailable?.(editor)).toBe(false);
    // Inside a column, only "Add column" is offered.
    expect(availableSlashCategories([COLUMNS_SLASH_CATEGORY], editor)[0]?.items.map((item) => item.id)).toEqual(["column-add"]);
    expect(editor.commands.insertColumns(2)).toBe(false);
    expect(widths(editor)).toHaveLength(1);

    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    for (const item of countItems) expect(item.isAvailable?.(editor)).toBe(true);
    expect(availableSlashCategories([COLUMNS_SLASH_CATEGORY], editor)[0].items).toHaveLength(4);

    const four = COLUMNS_SLASH_CATEGORY.items.find((item) => item.id === "columns-4");
    four?.command(editor, { from: editor.state.selection.from, to: editor.state.selection.to });

    const fresh = headless(doc(para("")));
    fresh.commands.setTextSelection(1);
    const two = COLUMNS_SLASH_CATEGORY.items.find((item) => item.id === "columns-2");
    two?.command(fresh, { from: fresh.state.selection.from, to: fresh.state.selection.to });
    const caret = fresh.state.selection.$from;
    const parents: string[] = [];
    for (let depth = caret.depth; depth > 0; depth -= 1) parents.push(caret.node(depth).type.name);
    expect(parents).toEqual(["column", "columns"]);
    const counts: number[] = [];
    editor.state.doc.forEach((node) => {
      if (node.type.name === "columns") counts.push(node.childCount);
    });
    expect(counts).toContain(4);
  });
});

interface RepairAwareness {
  getStates(): Map<number, { blockcnRepair?: { eligible?: boolean } }>;
  setLocalStateField(field: string, value: unknown): void;
  on(event: string, cb: () => void): void;
  off(event: string, cb: () => void): void;
  emit(): void;
}

function repairAwareness(localId: number, states: Map<number, { blockcnRepair?: { eligible?: boolean } }>): RepairAwareness {
  const listeners = new Set<() => void>();
  return {
    getStates: () => states,
    setLocalStateField(field, value) {
      const prev = states.get(localId) ?? {};
      states.set(localId, { ...prev, [field]: value as { eligible?: boolean } });
    },
    on(_event, cb) {
      listeners.add(cb);
    },
    off(_event, cb) {
      listeners.delete(cb);
    },
    emit() {
      for (const listener of [...listeners]) listener();
    },
  };
}

describe("R2: only editable clients repair column layout", () => {
  function collabEditor({
    document = new Y.Doc(),
    fragment,
    editable = true,
    awareness,
    extensions = [],
  }: {
    document?: Y.Doc;
    fragment?: Y.XmlFragment;
    editable?: boolean;
    awareness?: RepairAwareness;
    extensions?: Extension[];
  }) {
    const collab = fragment
      ? Collaboration.configure({ fragment, provider: awareness ? { awareness } : null })
      : awareness
        ? Collaboration.configure({ document, provider: { awareness } })
        : null;
    const editor = new CoreEditor({
      editable,
      extensions: [
        ...createEditorExtensions({ history: false }),
        ...columnsExtensions,
        ...extensions,
        ...(collab ? [collab] : []),
      ],
    });
    editors.push(editor);
    editor.commands.setContent(doc(columns(column("a"), column("b")), para("x")));
    return editor;
  }

  it("a read-only client with the lowest clientID does not repair; the editable client does", async () => {
    const viewerDoc = new Y.Doc();
    const writerDoc = new Y.Doc();
    viewerDoc.clientID = 1;
    writerDoc.clientID = 2;
    const states = new Map<number, { blockcnRepair?: { eligible?: boolean } }>([
      [1, { blockcnRepair: { eligible: false } }],
      [2, { blockcnRepair: { eligible: true } }],
    ]);
    const viewer = collabEditor({ document: viewerDoc, editable: false, awareness: repairAwareness(1, states) });
    const writer = collabEditor({ document: writerDoc, awareness: repairAwareness(2, states) });
    await tick();
    expect(isLayoutRepairLeader(viewer)).toBe(false);
    expect(isLayoutRepairLeader(writer)).toBe(true);
    expect(states.get(1)?.blockcnRepair?.eligible).toBe(false);
    expect(states.get(2)?.blockcnRepair?.eligible).toBe(true);

    setBadWidths(viewer);
    setBadWidths(viewer, { isChangeOrigin: true, isUndoRedoOperation: false });
    await tick();
    expect(widths(viewer)).toEqual([[30, 30]]);

    setBadWidths(writer, { isChangeOrigin: true, isUndoRedoOperation: false });
    expect(widths(writer)).toEqual([[30, 30]]);
    await tick();
    expect(widths(writer)).toEqual([[50, 50]]);
  });

  it("a fragment-only collaboration config can lead and repairs a remote layout", async () => {
    const document = new Y.Doc();
    document.clientID = 4;
    const states = new Map<number, { blockcnRepair?: { eligible?: boolean } }>([
      [4, { blockcnRepair: { eligible: true } }],
    ]);
    const editor = collabEditor({
      fragment: document.getXmlFragment("default"),
      awareness: repairAwareness(4, states),
    });
    await tick();
    expect(isLayoutRepairLeader(editor)).toBe(true);
    setBadWidths(editor, { isChangeOrigin: true, isUndoRedoOperation: false });
    expect(widths(editor)).toEqual([[30, 30]]);
    await tick();
    expect(widths(editor)).toEqual([[50, 50]]);
  });

  it("hands repair to the next eligible client when the leader leaves", async () => {
    const document = new Y.Doc();
    const leaderId = document.clientID - 1;
    const states = new Map<number, { blockcnRepair?: { eligible?: boolean } }>([
      [leaderId, { blockcnRepair: { eligible: true } }],
      [document.clientID, { blockcnRepair: { eligible: true } }],
    ]);
    const awareness = repairAwareness(document.clientID, states);
    const editor = collabEditor({ document, awareness });
    // Tiptap emits `create` on a timeout, and that pass normalizes the document.
    await tick();
    expect(isLayoutRepairLeader(editor)).toBe(false);
    setBadWidths(editor, { isChangeOrigin: true, isUndoRedoOperation: false });
    expect(widths(editor)).toEqual([[30, 30]]);
    await tick();
    expect(widths(editor)).toEqual([[30, 30]]);

    states.delete(leaderId);
    awareness.emit();
    expect(isLayoutRepairLeader(editor)).toBe(true);
    await tick();
    expect(widths(editor)).toEqual([[50, 50]]);
  });

  it("repairs locally and warns once when collaboration has no Y.Doc", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const bare = Extension.create({
      name: "collaboration",
      addOptions() {
        return { document: null, fragment: null, provider: null };
      },
    });
    const editor = collabEditor({ extensions: [bare] });
    await tick();
    setBadWidths(editor, { isChangeOrigin: true, isUndoRedoOperation: false });
    expect(widths(editor)).toEqual([[30, 30]]);
    await tick();
    expect(widths(editor)).toEqual([[50, 50]]);
    const editor2 = collabEditor({ extensions: [bare] });
    await tick();
    setBadWidths(editor2, { isChangeOrigin: true, isUndoRedoOperation: false });
    await tick();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe("columns options", () => {
  it("min and max change the schema, and a short layout is padded on load", () => {
    const editor = createEditor(doc(para("x")), [...editorExtensions, ...createColumnsExtensions({ min: 3, max: 3 })]);
    editors.push(editor);
    const col = () => editor.schema.nodes.column.create({ width: 50 }, editor.schema.nodes.paragraph.create());
    expect(() => editor.schema.nodes.columns.createChecked({}, [col(), col()])).toThrow();
    expect(() => editor.schema.nodes.columns.createChecked({}, [col(), col(), col()])).not.toThrow();
    editor.commands.setContent(doc(columns(column("a"), column("b"))));
    expect(json(editor).content?.[0].content).toHaveLength(3);
    expect(addColumn(editor, 0)).toBe(false);
  });

  it("resizable: false hides the divider", async () => {
    const { container } = await mount({
      content: doc(columns(column("a"), column("b"))),
      kit: [...editorExtensions, ...createColumnsExtensions({ resizable: false })],
    });
    expect(container.querySelector(".column-resize")).toBeNull();
  });

  it("\"Add column\" adds an empty column after the caret's, evens the widths, and is one undo step", () => {
    const editor = headless(doc(columns(column("a"), column("b")), para("x")));
    const add = COLUMNS_SLASH_CATEGORY.items.find((item) => item.id === "column-add")!;
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    expect(add.isAvailable?.(editor)).toBe(false);
    editor.commands.setTextSelection(4);
    expect(add.isAvailable?.(editor)).toBe(true);
    add.command(editor, { from: 4, to: 4 });
    const layout = (json(editor).content ?? [])[0]!;
    expect((layout.content ?? []).map((col) => col.content?.[0]?.content?.[0]?.text ?? "")).toEqual(["a", "", "b"]);
    expect(widths(editor)[0]).toEqual(evenWidths(3));
    // The caret is in the new, middle column.
    const $caret = editor.state.selection.$from;
    expect($caret.node(2).type.name).toBe("column");
    expect($caret.index(1)).toBe(1);
    editor.commands.undo();
    expect(widths(editor)).toEqual([[50, 50]]);
  });

  it("\"Add column\" is hidden once the layout is full", () => {
    const editor = headless(doc(columns(column("a", 20), column("b", 20), column("c", 20), column("d", 20), column("e", 20))));
    editor.commands.setTextSelection(4);
    const add = COLUMNS_SLASH_CATEGORY.items.find((item) => item.id === "column-add")!;
    expect(add.isAvailable?.(editor)).toBe(false);
    expect(editor.commands.insertColumnAfter()).toBe(false);
  });

  // Pre-launch review: the layout repair read an attribute step's position in the final document.
  it("a column attribute change followed by a deletion before it does not throw", () => {
    const editor = headless(doc(para("Hello wonderful world"), columns(column("a"), column("b"))));
    const colPos = editor.state.doc.child(0).nodeSize + 1 + editor.state.doc.child(1).child(0).nodeSize;
    const tr = editor.state.tr.setNodeAttribute(colPos, "width", 50).delete(2, 21);
    expect(() => editor.view.dispatch(tr)).not.toThrow();
    expect(editor.state.doc.child(0).textContent).toBe("Hd");
  });

  it("re-reads a nested columns node after an inner structural repair changes its size", () => {
    const editor = headless(doc(columns({ type: "column", attrs: { width: 50 }, content: [columns(column("a"), column("b"))] }, column("right"))));
    const invalidOuter = editor.schema.nodes.columns.create(null, [
      editor.schema.nodes.column.create(
        { width: 30 },
        editor.schema.nodes.columns.create(
          null,
          editor.schema.nodes.column.create({ width: 100 }, editor.schema.nodes.paragraph.create(null, editor.schema.text("only"))),
        ),
      ),
      editor.schema.nodes.column.create({ width: 30 }, editor.schema.nodes.paragraph.create(null, editor.schema.text("right"))),
    ]);
    const tr = editor.state.tr.replaceWith(0, editor.state.doc.firstChild!.nodeSize, invalidOuter);
    expect(() => editor.view.dispatch(tr)).not.toThrow();
    expect(widths(editor)[0]).toEqual([50, 50]);
    expect(JSON.stringify(editor.getJSON())).not.toContain('"columns","content":[{"type":"column","attrs":{"width":100}');
  });
});


describe("K29: normalizeColumns on a transaction that already has steps", () => {
  it("repairs a later columns block after an earlier range unwrapped one", () => {
    const editor = headless(doc(para("start")));
    const schema = editor.schema;
    const start = schema.nodeFromJSON(
      doc(columns(column("a", 100)), para("mid"), columns(column("c", 10), column("d", 10))),
    );
    const tr = EditorState.create({ doc: start, schema }).tr;
    // First changed range: the lone column (unwrapped, so the doc shrinks).
    normalizeColumns(tr, 0, start.child(0).nodeSize);
    // Second range, in tr.doc's current coordinates, as the appendTransaction loop passes it.
    let second = -1;
    tr.doc.forEach((node, offset) => {
      if (node.type.name === "columns") second = offset;
    });
    normalizeColumns(tr, second, tr.doc.content.size);
    const widthsAfter: number[] = [];
    tr.doc.lastChild?.forEach((child) => widthsAfter.push(child.attrs.width as number));
    expect(widthsAfter).toEqual([50, 50]);
  });
});
