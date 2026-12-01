import { Editor, getSchema } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { Fragment, Slice } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { loadMarkdownManager, parseMarkdown } from "@/editor-core/markdown/manager";
import { serializeHtmlBody, serializeMarkdown } from "../../../lib/export/serialize";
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

/** What a paste of several paragraphs dispatches: an open slice, so the outer ones join the text around the caret. */
function pasteParagraphs(editor: Editor, ...texts: string[]) {
  const { schema } = editor.state;
  const paragraphs = texts.map((value) => schema.nodes.paragraph!.create(null, schema.text(value)));
  editor.view.dispatch(editor.state.tr.replaceSelection(new Slice(Fragment.from(paragraphs), 1, 1)));
}

/** The text of each text block, joined with "|" (list wrappers add no separator of their own). */
function textblocks(editor: Editor): string {
  const out: string[] = [];
  editor.state.doc.descendants((node) => {
    if (node.isTextblock) out.push(node.textContent);
  });
  return out.join("|");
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

// Audit 2026-11-15 round 2 (FIX_PROGRESS "Round 8 audit", T1–T5). Fixed; kept as regression tests.
describe("audit round 2: suggestion tracking (known bugs)", () => {
  it("T1 tracks a deletion that spans two paragraphs", () => {
    const editor = mount("<p>Hello</p><p>World</p>");
    select(editor, 3, 10);
    editor.commands.deleteSelection();
    expect(ids(editor).length).toBeGreaterThan(0);
  });

  it("T2 tracks deleting an inline atom (hard break)", () => {
    const editor = mount("<p>a<br>b</p>");
    select(editor, 2, 3);
    editor.commands.deleteSelection();
    expect(ids(editor).length).toBeGreaterThan(0);
  });

  it("T1 tracks a multi-paragraph paste and not Enter", () => {
    const pasted = mount("<p>Hello</p>");
    pasted.commands.insertContent("<p>One</p><p>Two</p>");
    expect(ids(pasted).some((item) => item.kind === "blockInsert")).toBe(true);
    expect(pasted.getText()).toContain("Hello");
    const split = mount("<p>Hello</p>");
    split.commands.setTextSelection(3);
    split.commands.enter();
    expect(ids(split)).toHaveLength(0);
    expect(split.getText()).toBe("He\n\nllo");
  });

  it("T3 Backspace moves the caret before the tracked deletion", () => {
    const editor = mount();
    const tr = editor.state.tr.delete(5, 6);
    tr.setSelection(TextSelection.create(tr.doc, 5));
    editor.view.dispatch(tr);
    expect(editor.state.selection.from).toBe(5);
  });

  it("T4 text typed inside another author's deletion is not deleted with it", () => {
    let user = grace;
    const editor = new Editor({
      extensions: [...createEditorExtensions(), ...createSuggestionExtensions({ getCurrentUser: () => user })],
      content: "<p>Hello</p>",
    });
    editors.push(editor);
    editor.commands.setSuggestionMode("suggesting");
    select(editor, 1, 6);
    editor.commands.deleteSelection();
    user = ada;
    editor.commands.insertContentAt(3, "X");
    editor.commands.acceptAllSuggestions();
    expect(editor.getText()).toBe("X");
  });

  it("T5 a character limit does not drop suggestion tracking", () => {
    const editor = new Editor({
      extensions: [
        ...createEditorExtensions({ core: { documentStats: { limit: { characters: 5 } } } }),
        ...createSuggestionExtensions({ getCurrentUser: () => ada }),
      ],
      content: "<p>Hello</p>",
    });
    editors.push(editor);
    editor.commands.setSuggestionMode("suggesting");
    select(editor, 1, 6);
    editor.commands.insertContent("Hi");
    expect(ids(editor).length).toBeGreaterThan(0);
  });
});

// Audit 2026-11-15 round 3 (FIX_PROGRESS "Round 9 audit", V1–V5). Fixed; kept as regression tests.
describe("audit round 3: suggestion tracking", () => {
  it("V1 forward Delete moves the caret past the tracked deletion", () => {
    const editor = mount();
    select(editor, 3);
    const tr = editor.state.tr.delete(3, 4);
    tr.setSelection(TextSelection.create(tr.doc, 3));
    editor.view.dispatch(tr);
    expect(editor.state.selection.from).toBe(4);
  });

  it("V2 rejecting a cross-paragraph deletion restores both paragraphs", () => {
    const editor = mount("<p>Hello</p><p>World</p>");
    select(editor, 3, 10);
    editor.commands.deleteSelection();
    editor.commands.rejectAllSuggestions();
    expect(editor.state.doc.childCount).toBe(2);
    expect(editor.getText({ blockSeparator: "|" })).toBe("Hello|World");
  });

  it("V3 tracks a multi-paragraph paste in the middle of a paragraph", () => {
    const editor = mount();
    select(editor, 3);
    editor.commands.insertContent("<p>One</p><p>Two</p>");
    expect(ids(editor).length).toBeGreaterThan(0);
  });

  it("V4 tracks a deletion from a code block into a paragraph", () => {
    const editor = mount("<pre><code>abc</code></pre><p>He<strong>llo</strong></p>");
    select(editor, 2, 10);
    editor.commands.deleteSelection();
    expect(ids(editor).length).toBeGreaterThan(0);
  });

  it("V5 Replace All is tracked in suggesting mode", () => {
    const editor = mount("<p>foo bar</p><p>foo</p>");
    editor.commands.openReplace();
    editor.commands.setFindQuery("foo");
    editor.commands.setFindReplacement("X");
    editor.commands.replaceAll();
    expect(ids(editor).length).toBeGreaterThan(0);
  });

  it("V1 repeated forward Delete walks forward instead of stacking marks", () => {
    const editor = mount();
    select(editor, 3);
    for (let i = 0; i < 2; i += 1) {
      const from = editor.state.selection.from;
      const tr = editor.state.tr.delete(from, from + 1);
      tr.setSelection(TextSelection.create(tr.doc, from));
      editor.view.dispatch(tr);
    }
    expect(editor.getText()).toBe("Hello");
    expect(editor.getHTML().match(/<del /g)).toHaveLength(1);
    expect(editor.getHTML()).toContain(">ll</del>");
  });

  it("V1 Backspace keeps the caret before the deleted text", () => {
    const editor = mount();
    select(editor, 4);
    const tr = editor.state.tr.delete(3, 4);
    tr.setSelection(TextSelection.create(tr.doc, 3));
    editor.view.dispatch(tr);
    expect(editor.state.selection.from).toBe(3);
  });

  it("V2 accepting a cross-paragraph deletion joins the paragraphs", () => {
    const editor = mount("<p>Hello</p><p>World</p>");
    select(editor, 3, 10);
    editor.commands.deleteSelection();
    expect(editor.getText({ blockSeparator: "|" })).toBe("Hello|World");
    editor.commands.acceptAllSuggestions();
    expect(editor.state.doc.childCount).toBe(1);
    expect(editor.getText()).toBe("Herld");
  });

  it("V2 a rule inside a cross-paragraph deletion survives a reject and goes on accept", () => {
    const content = "<p>Hello</p><hr><p>World</p>";
    const rejected = mount(content);
    select(rejected, 3, 11);
    rejected.commands.deleteSelection();
    rejected.commands.rejectAllSuggestions();
    expect(rejected.getHTML()).toBe(mount(content).getHTML().replace(/ data-suggestion="[^"]*"/g, ""));
    expect(rejected.state.doc.child(1).type.name).toBe("horizontalRule");

    const accepted = mount(content);
    select(accepted, 3, 11);
    accepted.commands.deleteSelection();
    accepted.commands.acceptAllSuggestions();
    expect(accepted.state.doc.childCount).toBe(1);
    expect(accepted.getText()).toBe("Herld");
  });

  it("V2 Backspace at the start of a paragraph is still a plain join", () => {
    const editor = mount("<p>Hello</p><p>World</p>");
    editor.view.dispatch(editor.state.tr.delete(6, 8));
    expect(editor.getText()).toBe("HelloWorld");
    expect(ids(editor)).toHaveLength(0);
  });

  it("V2 deleting your own pasted paragraphs really deletes them", () => {
    const editor = mount("<p>Hello</p>");
    select(editor, 3);
    pasteParagraphs(editor, "One", "Two");
    expect(editor.getText({ blockSeparator: "|" })).toBe("HeOne|Twollo");
    // From "One" to just before "llo": only this author's insertion.
    select(editor, 3, editor.state.doc.child(0).nodeSize + 4);
    editor.commands.deleteSelection();
    expect(editor.getText()).toBe("Hello");
    expect(ids(editor)).toHaveLength(0);
  });

  it("V3 rejecting a multi-paragraph paste restores the one paragraph; accepting keeps the split", () => {
    const rejected = mount();
    select(rejected, 3);
    pasteParagraphs(rejected, "One", "Mid", "Two");
    expect(rejected.getText({ blockSeparator: "|" })).toBe("HeOne|Mid|Twollo");
    expect(ids(rejected)).toHaveLength(1);
    rejected.commands.rejectAllSuggestions();
    expect(rejected.state.doc.childCount).toBe(1);
    expect(rejected.getText()).toBe("Hello");

    const accepted = mount();
    select(accepted, 3);
    pasteParagraphs(accepted, "One", "Mid", "Two");
    accepted.commands.acceptAllSuggestions();
    expect(accepted.getText({ blockSeparator: "|" })).toBe("HeOne|Mid|Twollo");
    expect(ids(accepted)).toHaveLength(0);
  });

  it("V5 Replace All is undone by Reject All", () => {
    const editor = mount("<p>foo bar</p><p>foo</p>");
    editor.commands.openReplace();
    editor.commands.setFindQuery("foo");
    editor.commands.setFindReplacement("X");
    editor.commands.replaceAll();
    editor.commands.rejectAllSuggestions();
    expect(editor.getText({ blockSeparator: "|" })).toBe("foo bar|foo");
    expect(ids(editor)).toHaveLength(0);
  });

  it("V4 a deletion from a code block into a paragraph marks the code part; reject restores it, accept matches a plain delete", () => {
    const content = "<pre><code>abc</code></pre><p>He<strong>llo</strong></p>";
    const rejected = mount(content);
    const original = rejected.getJSON();
    select(rejected, 2, 10);
    rejected.commands.deleteSelection();
    expect(ids(rejected)).toHaveLength(1);
    expect(rejected.getHTML()).toMatch(/<pre><code[^>]*>a<del [^>]*>bc<\/del><\/code><\/pre>/);
    rejected.commands.rejectAllSuggestions();
    expect(rejected.getJSON()).toEqual(original);

    const accepted = mount(content);
    select(accepted, 2, 10);
    accepted.commands.deleteSelection();
    accepted.commands.acceptAllSuggestions();
    const plain = mount(content);
    plain.commands.setSuggestionMode("editing");
    select(plain, 2, 10);
    plain.commands.deleteSelection();
    expect(accepted.getJSON()).toEqual(plain.getJSON());
  });

  it("V4 typing inside a code block is tracked", () => {
    const editor = mount("<pre><code>abc</code></pre>");
    editor.commands.insertContentAt(4, "d");
    expect(ids(editor)).toMatchObject([{ kind: "insert", text: "d" }]);
    editor.commands.rejectAllSuggestions();
    expect(editor.state.doc.firstChild!.textContent).toBe("abc");
  });

  it("V4 code blocks still refuse formatting marks", () => {
    const editor = mount("<pre><code>abc</code></pre>");
    editor.commands.setSuggestionMode("editing");
    select(editor, 1, 4);
    editor.commands.toggleBold();
    expect(editor.getHTML()).not.toContain("<strong>");
  });

  // Pre-launch review, finding 1: Accept applied its steps from the end of the document, and the code
  // highlighter read an attribute step's position in the final document, which could be past its end.
  it("accepting a paste over a long selection does not throw", () => {
    const editor = mount("<p>Hello wonderful world of very many words here</p>");
    select(editor, 3, 44);
    pasteParagraphs(editor, "One", "Mid", "Two");
    const id = ids(editor)[0]!.id;
    expect(() => editor.commands.acceptSuggestion(id)).not.toThrow();
    expect(editor.getText({ blockSeparator: "|" })).toBe("HeOne|Mid|Twore");
    expect(ids(editor)).toHaveLength(0);
  });

  it("Accept All after a deletion and an inserted rule does not throw", () => {
    const editor = mount("<p>Hello wonderful world</p><p>tail</p>");
    select(editor, 2, 21);
    editor.commands.deleteSelection();
    editor.commands.insertContentAt(editor.state.doc.content.size, "<hr>");
    expect(() => editor.commands.acceptAllSuggestions()).not.toThrow();
    expect(ids(editor)).toHaveLength(0);
    expect(editor.getText({ blockSeparator: "|" })).toMatch(/^Hd\|tail/);
  });

  // Pre-launch review, finding 2: above 300 matches Replace All batched into one cross-block step,
  // which suggesting mode recorded as a single replacement of the whole document.
  it("Replace All over more than 300 matches records one suggestion per match", () => {
    const editor = mount("<p>foo</p>".repeat(320));
    editor.commands.openReplace();
    editor.commands.setFindQuery("foo");
    editor.commands.setFindReplacement("X");
    editor.commands.replaceAll();
    expect(editor.state.doc.childCount).toBe(320);
    expect(ids(editor)).toHaveLength(320);
    expect(() => editor.commands.acceptAllSuggestions()).not.toThrow();
    expect(editor.state.doc.textContent).toBe("X".repeat(320));
  }, 60_000);

  // Pre-launch review, finding 3: blocks pasted mid-paragraph split it with no new text to mark,
  // so rejecting them left "He" and "llo" apart.
  it("rejecting a list pasted into a paragraph joins the paragraph again; accepting keeps the split", () => {
    const paste = (editor: Editor) => {
      const { schema } = editor.state;
      const item = (value: string) => schema.nodes.listItem!.create(null, schema.nodes.paragraph!.create(null, schema.text(value)));
      const list = schema.nodes.bulletList!.create(null, ["A", "B", "C"].map(item));
      const slice = new Slice(Fragment.from([schema.nodes.paragraph!.create(), list, schema.nodes.paragraph!.create()]), 1, 1);
      editor.view.dispatch(editor.state.tr.replaceSelection(slice));
    };
    const rejected = mount();
    select(rejected, 3);
    paste(rejected);
    expect(textblocks(rejected)).toBe("He|A|B|C|llo");
    rejected.commands.rejectAllSuggestions();
    expect(rejected.state.doc.childCount).toBe(1);
    expect(rejected.getText()).toBe("Hello");

    const accepted = mount();
    select(accepted, 3);
    paste(accepted);
    accepted.commands.acceptAllSuggestions();
    expect(textblocks(accepted)).toBe("He|A|B|C|llo");
    expect(ids(accepted)).toHaveLength(0);
  });

  it("rejecting a list inserted between paragraphs does not join them", () => {
    const editor = mount("<p>One</p><p>Two</p>");
    editor.commands.insertContentAt(5, "<ul><li><p>A</p></li></ul>");
    expect(textblocks(editor)).toBe("One|A|Two");
    editor.commands.rejectAllSuggestions();
    expect(textblocks(editor)).toBe("One|Two");
  });

  // Launch audit L8: Reject widened into whatever text blocks sat beside the pasted blocks, so once
  // the real second half was deleted it joined an unrelated paragraph ("HeNext").
  // L14: a paste with text on only one side never joined the halves.
  describe("a paste that splits a paragraph", () => {
    const pasteList = (editor: Editor, first = "", last = "") => {
      const { schema } = editor.state;
      const paragraph = (value: string) => schema.nodes.paragraph!.create(null, value ? schema.text(value) : null);
      const item = (value: string) => schema.nodes.listItem!.create(null, paragraph(value));
      const list = schema.nodes.bulletList!.create(null, ["A", "B"].map(item));
      editor.view.dispatch(editor.state.tr.replaceSelection(new Slice(Fragment.from([paragraph(first), list, paragraph(last)]), 1, 1)));
    };

    it("L8 does not join an unrelated paragraph when the second half was deleted", () => {
      const editor = mount("<p>Hello</p><p>Next</p>");
      select(editor, 3);
      pasteList(editor);
      expect(textblocks(editor)).toBe("He|A|B|llo|Next");
      editor.commands.setSuggestionMode("editing");
      let pos = -1;
      let size = 0;
      editor.state.doc.forEach((node, offset) => {
        if (node.textContent === "llo") [pos, size] = [offset, node.nodeSize];
      });
      editor.view.dispatch(editor.state.tr.delete(pos, pos + size));
      expect(textblocks(editor)).toBe("He|A|B|Next");
      editor.commands.rejectAllSuggestions();
      expect(textblocks(editor)).toBe("He|Next");
    });

    it("K9 joins only with the original first half, not an unrelated paragraph inserted before it", () => {
      const editor = mount("<p>Hello</p><p>Next</p>");
      select(editor, 3);
      pasteList(editor);
      expect(textblocks(editor)).toBe("He|A|B|llo|Next");
      editor.commands.setSuggestionMode("editing");
      let pos = -1;
      editor.state.doc.forEach((node, offset) => {
        if (node.textContent === "llo") pos = offset;
      });
      editor.view.dispatch(editor.state.tr.insert(pos, editor.schema.nodes.paragraph.create(null, editor.schema.text("Mid"))));
      expect(textblocks(editor)).toBe("He|A|B|Mid|llo|Next");
      editor.commands.rejectAllSuggestions();
      expect(textblocks(editor)).toBe("He|Mid|llo|Next");
    });

    it.each([
      ["text before the list", "x", "", "Hex|A|B|llo"],
      ["text after the list", "", "y", "He|A|B|yllo"],
      ["text on both sides", "x", "y", "Hex|A|B|yllo"],
      ["no text", "", "", "He|A|B|llo"],
    ])("L14 rejecting a paste with %s joins the paragraph again", (_label, first, last, pasted) => {
      const rejected = mount();
      select(rejected, 3);
      pasteList(rejected, first, last);
      expect(textblocks(rejected)).toBe(pasted);
      expect(ids(rejected)).toHaveLength(1);
      rejected.commands.rejectAllSuggestions();
      expect(textblocks(rejected)).toBe("Hello");

      const accepted = mount();
      select(accepted, 3);
      pasteList(accepted, first, last);
      accepted.commands.acceptAllSuggestions();
      expect(textblocks(accepted)).toBe(pasted);
      expect(ids(accepted)).toHaveLength(0);
      expect(accepted.getHTML()).not.toContain("split");
    });

    it("K10 splitting the tagged second half keeps that later split after Reject All", () => {
      const editor = mount();
      select(editor, 3);
      pasteList(editor);
      expect(textblocks(editor)).toBe("He|A|B|llo");
      let splitPos = -1;
      editor.state.doc.forEach((node, offset) => {
        if (node.textContent === "llo") splitPos = offset + 2;
      });
      select(editor, splitPos);
      editor.commands.enter();
      expect(textblocks(editor)).toBe("He|A|B|l|lo");
      editor.commands.rejectAllSuggestions();
      expect(textblocks(editor)).toBe("Hel|lo");
    });

    it("K10/K32 the same holds when the Enter is made in editing mode", () => {
      const editor = mount();
      select(editor, 3);
      pasteList(editor);
      let splitPos = -1;
      editor.state.doc.forEach((node, offset) => {
        if (node.textContent === "llo") splitPos = offset + 2;
      });
      editor.commands.setSuggestionMode("editing");
      select(editor, splitPos);
      editor.commands.enter();
      expect(textblocks(editor)).toBe("He|A|B|l|lo");
      editor.commands.rejectAllSuggestions();
      expect(textblocks(editor)).toBe("Hel|lo");
    });

    it("the second half is not highlighted as inserted text", () => {
      const editor = mount();
      select(editor, 3);
      pasteList(editor);
      const highlighted = [...editor.view.dom.querySelectorAll(".blockcn-suggestion-block")].map((node) => node.textContent);
      expect(highlighted).not.toContain("llo");
    });
  });

  // Pre-launch review, finding 4: a schema built without an editor (getSchema, generateJSON) used to
  // refuse suggestion marks in code blocks.
  it("a schema built without an editor lets code hold suggestion marks, still not formatting", () => {
    const withSuggestions = getSchema([...createEditorExtensions(), ...createSuggestionExtensions({ getCurrentUser: () => ada })]);
    const code = withSuggestions.nodes.codeBlock!;
    expect(code.allowsMarkType(withSuggestions.marks.suggestionDelete!)).toBe(true);
    expect(code.allowsMarkType(withSuggestions.marks.bold!)).toBe(false);
    // Without the add-on the schema is still valid, and code still takes no formatting.
    const plain = getSchema(createEditorExtensions());
    expect(plain.nodes.codeBlock!.allowsMarkType(plain.marks.bold!)).toBe(false);
  });

  // Pre-launch review, finding 5: the replacement copied the marks where each match started,
  // including another author's deletion, so accepting that deletion removed the new text.
  it("Replace All inside someone else's deletion does not inherit the deletion", () => {
    const editor = mount("<p>keep foo here</p>", grace);
    select(editor, 6, 9);
    editor.commands.deleteSelection();
    editor.commands.setSuggestionMode("editing");
    editor.commands.openReplace();
    editor.commands.setFindQuery("foo");
    editor.commands.setFindReplacement("bar");
    editor.commands.replaceAll();
    editor.commands.acceptAllSuggestions();
    expect(editor.getText()).toBe("keep bar here");
  });

  // Launch audit L9: P5 dropped every annotation from the replacement, including a pending
  // insertion, so rejecting Ada's insertion after an editing-mode Replace All left "keep barhere".
  describe("Replace All inside a pending insertion", () => {
    const inserted = (text: string) => ({
      type: "text",
      text,
      marks: [{ type: "suggestionInsert", attrs: { id: "s-ada", authorId: "ada", authorName: "Ada", createdAt: 1, color: "#15803d" } }],
    });
    const paragraph = (...content: object[]) => ({ type: "paragraph", content });
    const replaceAll = (editor: Editor, query: string, replacement: string) => {
      editor.commands.setSuggestionMode("editing");
      editor.commands.openReplace();
      editor.commands.setFindQuery(query);
      editor.commands.setFindReplacement(replacement);
      editor.commands.replaceAll();
    };

    it("L9 keeps the replacement in the insertion: reject removes it, accept keeps it", () => {
      const doc = { type: "doc", content: [paragraph({ type: "text", text: "keep " }, inserted("foo "), { type: "text", text: "here" })] };
      const rejected = mount();
      rejected.commands.setContent(doc);
      replaceAll(rejected, "foo", "bar");
      expect(rejected.getText()).toBe("keep bar here");
      rejected.commands.rejectAllSuggestions();
      expect(rejected.getText()).toBe("keep here");

      const accepted = mount();
      accepted.commands.setContent(doc);
      replaceAll(accepted, "foo", "bar");
      accepted.commands.acceptAllSuggestions();
      expect(accepted.getText()).toBe("keep bar here");
    });

    it("L9 holds on the batched path too (more than 300 matches, editing mode)", () => {
      const doc = { type: "doc", content: Array.from({ length: 320 }, () => paragraph({ type: "text", text: "k " }, inserted("foo"))) };
      const editor = mount();
      editor.commands.setContent(doc);
      replaceAll(editor, "foo", "bar");
      expect(editor.state.doc.textContent).toBe("k bar".repeat(320));
      editor.commands.rejectAllSuggestions();
      expect(editor.state.doc.textContent).toBe("k ".repeat(320));
    }, 60_000);

    it("a match that is only partly inside the insertion does not take the insertion over", () => {
      const doc = { type: "doc", content: [paragraph({ type: "text", text: "keep " }, inserted("fo"), { type: "text", text: "o here" })] };
      const editor = mount();
      editor.commands.setContent(doc);
      replaceAll(editor, "foo", "bar");
      expect(editor.getText()).toBe("keep bar here");
      editor.commands.rejectAllSuggestions();
      expect(editor.getText()).toBe("keep bar here");
    });
  });

  // Pre-launch review, finding 7: export wrote pending suggestions out as plain text.
  it("HTML and Markdown export show pending suggestions as changes", () => {
    const editor = mount("<p>Hello world</p>");
    select(editor, 7, 12);
    editor.commands.insertContent("there");
    const json = editor.getJSON();
    const html = serializeHtmlBody(json, [], editor.schema);
    expect(html).toMatch(/<ins [^>]*title="Suggested by Ada"[^>]*>there<\/ins>/);
    expect(html).toMatch(/<del [^>]*>world<\/del>/);
    const markdown = serializeMarkdown(json, [], editor);
    expect(markdown).toContain("<del>world</del>");
    expect(markdown).toContain("<ins>there</ins>");
  });

  // Launch audit L15: code blocks exported their text flat, so an insertion looked accepted
  // and a deletion looked kept.
  it("L15 export shows pending suggestions inside code blocks", () => {
    const editor = mount();
    editor.commands.setContent({ type: "doc", content: [{ type: "codeBlock", attrs: { language: "js" }, content: [{ type: "text", text: "let a = 1;" }] }] });
    // "1" → "2": a deletion and an insertion inside the code.
    select(editor, 9, 10);
    editor.commands.insertContent("2");
    const json = editor.getJSON();
    const html = serializeHtmlBody(json, [], editor.schema);
    expect(html).toMatch(/<pre[^>]*>let a = <del [^>]*>1<\/del><ins [^>]*>2<\/ins>;<\/pre>/);
    const markdown = serializeMarkdown(json, [], editor);
    expect(markdown).toContain('data-language="js"');
    expect(markdown).toContain('<code class="language-js">let a = <del>1</del><ins>2</ins>;</code></pre>');
    expect(markdown).not.toContain("```");

    // Code without suggestions keeps its fence.
    const plain = mount();
    plain.commands.setContent({ type: "doc", content: [{ type: "codeBlock", attrs: { language: "js" }, content: [{ type: "text", text: "let a = 1;" }] }] });
    expect(serializeMarkdown(plain.getJSON(), [], plain)).toContain("```js\nlet a = 1;\n```");
  });

  it("K25 keeps a suggested code block's language, filename, and highlighted lines through Markdown", async () => {
    await loadMarkdownManager();
    const editor = mount();
    editor.commands.setContent({
      type: "doc",
      content: [
        {
          type: "codeBlock",
          attrs: { language: "js", filename: 'app".js', highlightLines: "1, 3-4" },
          content: [{ type: "text", text: "let a = 1;" }],
        },
      ],
    });
    select(editor, 9, 10);
    editor.commands.insertContent("2");
    const markdown = serializeMarkdown(editor.getJSON(), [], editor);
    expect(markdown).toContain('data-language="js"');
    expect(markdown).toContain("data-filename=\"app&quot;.js\"");
    expect(markdown).toContain('data-highlight="1,3-4"');
    expect(markdown).not.toContain("<script");
    const parsed = parseMarkdown(editor.extensionManager.extensions, markdown);
    expect(parsed?.content?.[0]).toMatchObject({
      type: "codeBlock",
      attrs: { language: "js", filename: 'app".js', highlightLines: "1,3-4" },
    });
  });
});


describe("K28: a split paste does not touch block link ids", () => {
  function pasteInListItem(editor: Editor) {
    let pos = -1;
    editor.state.doc.descendants((node, at) => {
      if (node.isText && node.text === "Hello world") pos = at + 6;
    });
    editor.commands.setTextSelection(pos);
    pasteParagraphs(editor, "x", "y");
  }
  const blockIds = (editor: Editor) => {
    const found: unknown[] = [];
    editor.state.doc.descendants((node) => {
      if (node.attrs.blockId) found.push(node.attrs.blockId);
    });
    return found;
  };
  const linkedDoc = {
    type: "doc",
    content: [
      { type: "paragraph", attrs: { blockId: "linked-top" }, content: [{ type: "text", text: "Top" }] },
      { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello world" }] }] }] },
    ],
  };

  function mountLinked() {
    const editor = mount("<p></p>");
    editor.commands.setSuggestionMode("editing");
    editor.commands.setContent(linkedDoc);
    editor.commands.setSuggestionMode("suggesting");
    return editor;
  }

  it("pasting inside a list item keeps the paragraph above's link id and adds none", () => {
    const editor = mountLinked();
    pasteInListItem(editor);
    expect(textblocks(editor)).toContain("Hello x|yworld");
    expect(blockIds(editor)).toEqual(["linked-top"]);
  });

  it("rejecting that paste joins the list item's halves again", () => {
    const editor = mountLinked();
    pasteInListItem(editor);
    editor.commands.rejectAllSuggestions();
    expect(textblocks(editor)).toContain("Top|Hello world");
    expect(blockIds(editor)).toEqual(["linked-top"]);
    editor.state.doc.descendants((node) => {
      expect(node.attrs.suggestion ?? null).toBeNull();
    });
  });

  it("the first half of a split can still be deleted as a tracked deletion", () => {
    const editor = mount("<p>Hello world</p><p>After</p>");
    select(editor, 7);
    pasteParagraphs(editor, "x", "y");
    // Delete the whole first block ("Hello x") as a top-level block.
    const first = editor.state.doc.child(0);
    editor.view.dispatch(editor.state.tr.delete(0, first.nodeSize));
    const kinds = suggestionItems(editor.state.doc).map((item) => item.kind);
    expect(kinds).toContain("blockDelete");
  });

  it("joining the halves yourself leaves no hidden tag behind", () => {
    const editor = mount("<p>Hello</p>");
    select(editor, 3);
    pasteParagraphs(editor, "One", "Two");
    select(editor, 3, editor.state.doc.child(0).nodeSize + 4);
    editor.commands.deleteSelection();
    expect(editor.getText()).toBe("Hello");
    editor.state.doc.descendants((node) => {
      expect(node.attrs.suggestion ?? null).toBeNull();
    });
  });
});
