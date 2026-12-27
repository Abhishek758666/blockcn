import { NodeSelection } from "@tiptap/pm/state";
import { Slice } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { acceptSlashItem, type BlockChange, type BlockMove } from "@/editor-core/hooks/blockHooks";
import type { SlashItem } from "@/editor-core/slash/items";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { createEditor, doc, p, text } from "@/test/editor";

const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function open(options: Parameters<typeof createEditorExtensions>[0] = {}) {
  const editor = createEditor(doc(p(text("one")), p(text("two"))), createEditorExtensions(options));
  editors.push(editor);
  return editor;
}

function paste(editor: Editor, plain: string) {
  const data = {
    files: [],
    types: ["text/plain"],
    getData: (type: string) => (type === "text/plain" ? plain : ""),
  } as unknown as DataTransfer;
  return (
    editor.view.someProp("handlePaste", (handler) =>
      handler(editor.view, { clipboardData: data } as ClipboardEvent, Slice.empty),
    ) ?? false
  );
}

describe("block hooks", () => {
  it("reports an inserted block once, including across undo", () => {
    const inserted: BlockChange[] = [];
    const editor = open({ onBlockInsert: (block) => inserted.push(block) });
    editor.commands.insertContentAt(editor.state.doc.content.size, { type: "paragraph", content: [{ type: "text", text: "added" }] });
    expect(inserted.map((block) => block.type)).toEqual(["paragraph"]);
    expect(inserted[0]?.json).toMatchObject({ type: "paragraph" });
    editor.commands.undo();
    expect(inserted).toHaveLength(1);
  });

  it("reports a deleted block and a moved block", () => {
    const deleted: string[] = [];
    const moved: BlockMove[] = [];
    const editor = open({
      onBlockDelete: (block) => deleted.push(block.json.content?.[0] && "text" in block.json.content[0] ? String(block.json.content[0].text) : block.type),
      onBlockMove: (block) => moved.push(block),
    });
    editor.commands.insertContentAt(editor.state.doc.content.size, { type: "paragraph", content: [{ type: "text", text: "three" }] });
    const first = editor.state.doc.firstChild!;
    editor.view.dispatch(editor.state.tr.delete(0, first.nodeSize));
    expect(deleted).toEqual(["one"]);
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    expect(editor.commands.moveBlockUp()).toBe(true);
    expect(moved.length).toBeGreaterThan(0);
    expect(moved[0]?.from).not.toBe(moved[0]?.to);
  });

  it("skips a remote change unless includeRemote is set", () => {
    const local: string[] = [];
    const remote: string[] = [];
    const skipped = open({ onBlockInsert: () => local.push("insert") });
    const included = open({ includeRemote: true, onBlockInsert: () => remote.push("insert") });
    const extension = included.extensionManager.extensions.find((entry) => entry.name === "blockcnHooks");
    expect(extension?.options.includeRemote).toBe(true);
    const paragraph = (editor: Editor) => editor.schema.nodes.paragraph.create();
    skipped.view.dispatch(
      skipped.state.tr.insert(skipped.state.doc.content.size, paragraph(skipped)).setMeta("y-sync$", { isChangeOrigin: true }),
    );
    included.view.dispatch(
      included.state.tr.insert(included.state.doc.content.size, paragraph(included)).setMeta("y-sync$", { isChangeOrigin: true }),
    );
    expect(skipped.getJSON().content).toHaveLength(3);
    expect(local).toEqual([]);
    expect(included.getJSON().content).toHaveLength(3);
    expect(remote).toEqual(["insert"]);
  });

  it("cancels a paste and can replace the pasted slice", () => {
    const editor = open({ onPaste: () => false });
    expect(paste(editor, "nope")).toBe(true);
    expect(editor.getText()).toBe("one\n\ntwo");

    const transformed = open({
      transformPastedContent: (slice) => {
        const schema = slice.content.firstChild?.type.schema;
        const node = (schema ?? transformed.schema).nodes.paragraph.create(null, (schema ?? transformed.schema).text("changed"));
        return new Slice(node.content, 0, 0);
      },
    });
    const slice = transformed.state.doc.slice(1, 4);
    const next = transformed.view.someProp("transformPasted", (handler) => handler(slice, transformed.view, false));
    expect(next?.content.textBetween(0, next.content.size)).toBe("changed");
  });

  it("reports a boolean when ProseMirror passes a dragged node selection", () => {
    const moves: boolean[] = [];
    const editor = open({
      onDrop: ({ moved }) => {
        moves.push(moved);
        return false;
      },
    });
    editor.view.posAtCoords = () => null;
    const selection = NodeSelection.create(editor.state.doc, 0);
    // Older prosemirror-view typings only accept a boolean for the fourth argument.
    for (const moved of [false, true, selection]) {
      editor.view.someProp("handleDrop", (handler) =>
        Reflect.apply(handler, undefined, [editor.view, new Event("drop"), Slice.empty, moved]),
      );
    }
    expect(moves).toEqual([false, true, true]);
  });

  it("cancels a drop", () => {
    const editor = open({ onDrop: () => false });
    const handled =
      editor.view.someProp("handleDrop", (handler) =>
        handler(editor.view, new Event("drop") as DragEvent, Slice.empty, false),
      ) ?? false;
    expect(handled).toBe(true);
  });

  it("cancels a slash selection", () => {
    const editor = open({ onSlashSelect: () => false });
    let ran = false;
    const item = { id: "note" } as SlashItem;
    expect(acceptSlashItem(editor, item, () => (ran = true))).toBe(false);
    expect(ran).toBe(false);
    const allowed = open({});
    expect(acceptSlashItem(allowed, item, () => (ran = true))).toBe(true);
    expect(ran).toBe(true);
  });
});
