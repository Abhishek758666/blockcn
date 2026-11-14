import { Editor } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { TextSelection } from "@tiptap/pm/state";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { suggestionItems } from "./suggestionModel";
import { createSuggestionExtensions, suggestionMode } from "./suggestionExtension";
import type { SuggestionAuthor } from "./suggestionTypes";

const ada: SuggestionAuthor = { id: "ada", name: "Ada", color: "#15803d" };
const grace: SuggestionAuthor = { id: "grace", name: "Grace", color: "#1d4ed8" };
const editors: Editor[] = [];

afterEach(() => {
  while (editors.length) editors.pop()?.destroy();
});

function mount(content = "<p>Hello</p>", user: SuggestionAuthor = ada) {
  const editor = new Editor({
    extensions: [...createEditorExtensions(), ...createSuggestionExtensions({ getCurrentUser: () => user })],
    content,
  });
  editors.push(editor);
  editor.commands.setSuggestionMode("suggesting");
  return editor;
}

function ids(editor: Editor) {
  return suggestionItems(editor.state.doc);
}

function select(editor: Editor, from: number, to = from) {
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, from, to)));
}

describe("suggestions", () => {
  it("marks an insertion and accepts it in one undo step", () => {
    const editor = mount();
    editor.commands.insertContentAt(6, "!");
    expect(editor.getText()).toBe("Hello!");
    expect(ids(editor)).toMatchObject([{ kind: "insert", authorId: "ada", text: "!" }]);
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getText()).toBe("Hello");
    expect(ids(editor)).toHaveLength(0);
    editor.commands.redo();
    const id = ids(editor)[0]!.id;
    expect(editor.commands.acceptSuggestion(id)).toBe(true);
    expect(editor.getText()).toBe("Hello!");
    expect(ids(editor)).toHaveLength(0);
  });

  it("joins continued typing into one insertion mark", () => {
    const editor = mount();
    editor.commands.insertContentAt(6, "Q");
    editor.commands.insertContentAt(7, "u");
    expect(editor.getText()).toBe("HelloQu");
    expect(ids(editor)).toMatchObject([{ kind: "insert", text: "Qu" }]);
    expect(editor.getHTML().match(/<ins /g)).toHaveLength(1);
  });

  it("keeps deleted text marked until it is accepted", () => {
    const editor = mount();
    select(editor, 5, 6);
    editor.commands.deleteSelection();
    expect(editor.getText()).toBe("Hello");
    expect(ids(editor)).toMatchObject([{ kind: "delete", text: "o" }]);
    const id = ids(editor)[0]!.id;
    expect(editor.commands.acceptSuggestion(id)).toBe(true);
    expect(editor.getText()).toBe("Hell");
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getText()).toBe("Hello");
  });

  it("tracks a replacement as one suggestion and rejects it back", () => {
    const editor = mount();
    select(editor, 1, 6);
    editor.commands.insertContent("Hi");
    expect(editor.getText()).toBe("HelloHi");
    const item = ids(editor)[0]!;
    expect(item.kind).toBe("replace");
    expect(item.text).toBe("Hi");
    expect(editor.commands.rejectSuggestion(item.id)).toBe(true);
    expect(editor.getText()).toBe("Hello");
    expect(ids(editor)).toHaveLength(0);
  });

  it("keeps two authors' suggestions apart", () => {
    let user = ada;
    const editor = new Editor({
      extensions: [...createEditorExtensions(), ...createSuggestionExtensions({ getCurrentUser: () => user })],
      content: "<p>Hello</p>",
    });
    editors.push(editor);
    editor.commands.setSuggestionMode("suggesting");
    editor.commands.insertContentAt(6, "!");
    user = grace;
    select(editor, 1, 2);
    editor.commands.deleteSelection();
    const items = ids(editor);
    expect(items.find((item) => item.authorId === "ada")?.kind).toBe("insert");
    expect(items.find((item) => item.authorId === "grace")?.kind).toBe("delete");
    expect(items.find((item) => item.authorId === "ada")?.color).not.toBe(items.find((item) => item.authorId === "grace")?.color);
    expect(editor.commands.acceptSuggestion(items.find((item) => item.authorId === "grace")!.id)).toBe(true);
    expect(editor.getText()).toContain("!");
    expect(editor.getText()).not.toContain("H");
  });

  it("does not track bold, and viewing blocks typing", () => {
    const editor = mount();
    select(editor, 1, 6);
    editor.commands.toggleBold();
    expect(ids(editor)).toHaveLength(0);
    expect(editor.getJSON().content?.[0]?.content?.[0]?.marks?.some((mark) => mark.type === "bold")).toBe(true);
    editor.commands.setSuggestionMode("viewing");
    expect(suggestionMode(editor)).toBe("viewing");
    editor.commands.insertContent("?");
    expect(editor.getText()).toBe("Hello");
  });

  it("records Turn into on the block and reject restores the paragraph", () => {
    const editor = mount();
    expect(editor.commands.setNode("heading", { level: 2 })).toBe(true);
    expect(editor.state.doc.firstChild?.type.name).toBe("heading");
    const item = ids(editor)[0]!;
    expect(item.kind).toBe("turn");
    expect(item.fromType).toBe("paragraph");
    expect(editor.commands.rejectSuggestion(item.id)).toBe(true);
    expect(editor.state.doc.firstChild?.type.name).toBe("paragraph");
    expect(ids(editor)).toHaveLength(0);
  });

  it("marks an inserted block and reject removes it", () => {
    const editor = mount();
    editor.commands.insertContentAt(editor.state.doc.content.size, { type: "paragraph", content: [{ type: "text", text: "Added" }] });
    const item = ids(editor).find((entry) => entry.kind === "blockInsert");
    expect(item?.text).toBe("Added");
    expect(editor.commands.rejectSuggestion(item!.id)).toBe(true);
    expect(editor.getText()).toBe("Hello");
  });

  it("marks a deleted top-level block and accept removes it", () => {
    const editor = mount("<p>Keep</p><p>Gone</p>");
    let pos = -1;
    let size = 0;
    editor.state.doc.forEach((node, offset) => {
      if (node.textContent === "Gone") {
        pos = offset;
        size = node.nodeSize;
      }
    });
    editor.view.dispatch(editor.state.tr.delete(pos, pos + size));
    expect(editor.getText()).toContain("Gone");
    const item = ids(editor).find((entry) => entry.kind === "blockDelete");
    expect(item?.text).toBe("Gone");
    expect(editor.commands.acceptSuggestion(item!.id)).toBe(true);
    expect(editor.getText()).toBe("Keep");
  });

  it("syncs a suggestion to a second collaborative editor", () => {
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
      ...createSuggestionExtensions({ getCurrentUser: () => ada }),
    ];
    const left = new Editor({ extensions: extensions(leftDoc) });
    const right = new Editor({ extensions: extensions(rightDoc) });
    editors.push(left, right);
    left.commands.setSuggestionMode("suggesting");
    left.commands.insertContent("!");
    expect(right.getText()).toContain("!");
    expect(ids(right).some((item) => item.kind === "insert")).toBe(true);
  });
});
