import { inflateRawSync } from "node:zlib";
import { Editor } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import type { Node as PMNode } from "@tiptap/pm/model";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createEditorExtensions } from "../../../editor-core/schema/extensions";
import { prepareExportDoc } from "../../../lib/export/registry";
import { serializeHtmlBody, serializeMarkdown } from "../../../lib/export/serialize";
import { exportDocxDocument } from "../../../lib/export/docx/exportDocx";
import { createEditor, fullSchemaExtensions } from "../../../test/editor";
import { createFootnoteExtensions, FOOTNOTE_SLASH_CATEGORY } from "./footnotes";
import { footnoteNumber } from "./numbering";
import { footnoteSerializers } from "./serialize";

const editors: Editor[] = [];

afterEach(() => {
  while (editors.length) editors.pop()?.destroy();
});

function mount() {
  const editor = createEditor("<p></p>", [...fullSchemaExtensions, ...createFootnoteExtensions()]);
  editors.push(editor);
  return editor;
}

function placed(doc: PMNode, type: string) {
  const found: { id: string; pos: number; size: number; text: string }[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === type) found.push({ id: String(node.attrs.id), pos, size: node.nodeSize, text: node.textContent });
  });
  return found;
}

function zipText(data: Uint8Array, name: string): string {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let eocd = -1;
  for (let i = data.length - 22; i >= 0; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not a zip");
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  for (let n = 0; n < count; n += 1) {
    const method = view.getUint16(offset + 10, true);
    const size = view.getUint32(offset + 20, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const local = view.getUint32(offset + 42, true);
    const entry = decoder.decode(data.subarray(offset + 46, offset + 46 + nameLen));
    if (entry === name) {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const compressed = data.subarray(start, start + size);
      return decoder.decode(method === 0 ? compressed : inflateRawSync(compressed));
    }
    offset += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`missing ${name}`);
}

describe("footnotes", () => {
  it("numbers in document order and renumbers after the references move", () => {
    const editor = mount();
    editor.commands.insertContent("A");
    expect(editor.commands.insertFootnote()).toBe(true);
    editor.commands.insertContent("first");
    const first = placed(editor.state.doc, "footnoteReference")[0]!;
    editor.commands.setTextSelection(first.pos + 1);
    editor.commands.insertContent("B");
    editor.commands.insertFootnote();
    editor.commands.insertContent("second");

    const refs = placed(editor.state.doc, "footnoteReference");
    expect(refs.map((ref) => footnoteNumber(editor.state.doc, ref.id))).toEqual([1, 2]);
    expect(placed(editor.state.doc, "footnote").map((note) => note.text)).toEqual(["first", "second"]);

    const later = refs[1]!;
    const earlier = refs[0]!;
    const tr = editor.state.tr.delete(later.pos, later.pos + later.size);
    tr.insert(tr.mapping.map(earlier.pos), editor.state.doc.nodeAt(later.pos)!);
    editor.view.dispatch(tr);

    const moved = placed(editor.state.doc, "footnoteReference");
    expect(moved.map((ref) => ref.id)).toEqual([later.id, earlier.id]);
    expect(moved.map((ref) => footnoteNumber(editor.state.doc, ref.id))).toEqual([1, 2]);
    expect(placed(editor.state.doc, "footnote").map((note) => note.id)).toEqual([later.id, earlier.id]);
  });

  it("removes the note with its reference, and undo restores both", () => {
    const editor = mount();
    editor.commands.insertFootnote();
    editor.commands.insertContent("kept");
    const ref = placed(editor.state.doc, "footnoteReference")[0]!;
    editor.view.dispatch(editor.state.tr.delete(ref.pos, ref.pos + ref.size));
    expect(placed(editor.state.doc, "footnote")).toEqual([]);
    expect(placed(editor.state.doc, "footnoteReference")).toEqual([]);
    editor.commands.undo();
    expect(placed(editor.state.doc, "footnoteReference")).toHaveLength(1);
    expect(placed(editor.state.doc, "footnote").map((note) => note.text)).toEqual(["kept"]);
  });

  it("inserts from the slash item and uses Mod-Alt-n, not Mod-Alt-f", () => {
    const editor = mount();
    FOOTNOTE_SLASH_CATEGORY.items[0]!.command(editor, { from: 1, to: 1 });
    expect(placed(editor.state.doc, "footnoteReference")).toHaveLength(1);
    const extension = editor.extensionManager.extensions.find((item) => item.name === "footnotes");
    expect(extension?.options.shortcut).toBe("Mod-Alt-n");
  });

  it("exports HTML anchors, Markdown footnotes, and a Word footnote", async () => {
    const editor = mount();
    editor.commands.insertContent("See");
    editor.commands.insertFootnote();
    editor.commands.insertContent("The note");
    const json = editor.getJSON();
    const html = serializeHtmlBody(json, [], editor.schema, footnoteSerializers);
    expect(html).toContain('id="fnref-1"');
    expect(html).toContain('href="#fn-1"');
    expect(html).toContain('id="fn-1"');
    expect(html).toContain("The note");

    const markdown = serializeMarkdown(prepareExportDoc(editor, json), [], editor);
    expect(markdown).toContain("[^1]");
    expect(markdown).toContain("[^1]: The note");

    const docx = await exportDocxDocument(json);
    const notes = zipText(docx.bytes, "word/footnotes.xml");
    const body = zipText(docx.bytes, "word/document.xml");
    expect(notes).toContain("The note");
    expect(body).toContain("footnoteReference");
  });

  it("syncs a footnote to a second collaborative editor", () => {
    const leftDoc = new Y.Doc();
    const rightDoc = new Y.Doc();
    const relay = (source: Y.Doc, target: Y.Doc) => {
      source.on("update", (update, origin) => {
        if (origin !== "remote") Y.applyUpdate(target, update, "remote");
      });
    };
    relay(leftDoc, rightDoc);
    relay(rightDoc, leftDoc);
    const extensions = (doc: Y.Doc) => [
      ...createEditorExtensions({ history: false }),
      Collaboration.configure({ document: doc }),
      ...createFootnoteExtensions(),
    ];
    const left = new Editor({ extensions: extensions(leftDoc) });
    const right = new Editor({ extensions: extensions(rightDoc) });
    editors.push(left, right);
    left.commands.insertFootnote();
    left.commands.insertContent("shared");
    expect(placed(right.state.doc, "footnoteReference")).toHaveLength(1);
    expect(placed(right.state.doc, "footnote").map((note) => note.text)).toEqual(["shared"]);
  });
});

// Audit 2026-11-15 round 3 (FIX_PROGRESS "Round 9 audit", N8).
describe("audit round 3: footnotes", () => {
  const ref = (id: string) => ({ type: "footnoteReference", attrs: { id } });
  const note = (id: string, ...content: object[]) => ({
    type: "footnote",
    attrs: { id },
    content: [{ type: "paragraph", content: content.length ? content : [{ type: "text", text: `note ${id}` }] }],
  });

  it("N8 deleting a reference also drops a note referenced only from its note", () => {
    const editor = createEditor(
      {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Body" }, ref("a")] },
          note("a", { type: "text", text: "see " }, ref("b")),
          note("b"),
        ],
      },
      [...fullSchemaExtensions, ...createFootnoteExtensions()],
    );
    editors.push(editor);
    const [first] = placed(editor.state.doc, "footnoteReference");
    editor.view.dispatch(editor.state.tr.delete(first!.pos, first!.pos + first!.size));
    expect(placed(editor.state.doc, "footnote")).toHaveLength(0);
    expect(placed(editor.state.doc, "footnoteReference")).toHaveLength(0);
    // One undo brings back the reference and both notes.
    editor.commands.undo();
    expect(placed(editor.state.doc, "footnote").map((entry) => entry.id)).toEqual(["a", "b"]);
  });

  it("N8 a footnote referenced twice gets unique reference ids in HTML", () => {
    const editor = mount();
    const json = {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "One" }, ref("a"), { type: "text", text: " two" }, ref("a")] }, note("a")],
    };
    const html = serializeHtmlBody(json, [], editor.schema, footnoteSerializers);
    const ids = [...html.matchAll(/ id="(fnref-[^"]+)"/g)].map((match) => match[1]);
    expect(ids).toEqual(["fnref-1", "fnref-1-2"]);
    expect(html).toContain('href="#fnref-1"');
  });
});
