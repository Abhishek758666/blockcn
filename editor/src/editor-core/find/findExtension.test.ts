import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { tableExtensions } from "@/components/editor/tableExtensions";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { createEditor, doc, p, text } from "@/test/editor";
import { FIND_MATCH_CAP, searchDocument } from "./findMatch";
import { findPluginKey } from "./findExtension";

const editors: { destroy(): void }[] = [];

afterEach(() => {
  while (editors.length) editors.pop()?.destroy();
});

function open(content: JSONContent | string = "<p>Hello world</p>", extensions = createEditorExtensions()) {
  const editor = createEditor(content, extensions);
  editors.push(editor);
  return editor;
}

const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.platform);

function press(editor: Editor, key: string, modifiers: { alt?: boolean; shift?: boolean; mod?: boolean } = {}) {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    altKey: modifiers.alt,
    shiftKey: modifiers.shift,
    metaKey: Boolean(modifiers.mod) && mac,
    ctrlKey: Boolean(modifiers.mod) && !mac,
  });
  return editor.view.someProp("handleKeyDown", (handler) => handler(editor.view, event)) ?? false;
}

function findState(editor: ReturnType<typeof open>) {
  const state = findPluginKey.getState(editor.state);
  if (!state) throw new Error("find is not installed");
  return state;
}

const rich: JSONContent = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        { type: "text", text: "hel", marks: [{ type: "bold" }] },
        { type: "text", text: "lo" },
      ],
    },
    { type: "codeBlock", content: [{ type: "text", text: "const answer" }] },
    { type: "callout", content: [{ type: "paragraph", content: [{ type: "text", text: "inside callout" }] }] },
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [
            { type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "cellword" }] }] },
          ],
        },
      ],
    },
    {
      type: "columns",
      content: [
        { type: "column", content: [{ type: "paragraph", content: [{ type: "text", text: "leftcol" }] }] },
        { type: "column", content: [{ type: "paragraph", content: [{ type: "text", text: "rightcol" }] }] },
      ],
    },
  ],
};

describe("find and replace", () => {
  it("matches ignoring case, and match-case narrows it", () => {
    const editor = open();
    editor.commands.openFind();
    editor.commands.setFindQuery("hello");
    expect(findState(editor).matches).toHaveLength(1);
    expect(findState(editor).matches[0]).toMatchObject({ from: 1, to: 6 });
    editor.commands.setFindOptions({ caseSensitive: true });
    expect(findState(editor).matches).toHaveLength(0);
    editor.commands.setFindQuery("Hello");
    expect(findState(editor).matches).toHaveLength(1);
  });

  it("matches a whole word and skips a longer word", () => {
    const editor = open("<p>Hello, HelloWorld</p>");
    editor.commands.openFind();
    editor.commands.setFindOptions({ wholeWord: true });
    editor.commands.setFindQuery("Hello");
    expect(findState(editor).matches).toHaveLength(1);
    expect(editor.state.doc.textBetween(findState(editor).matches[0]!.from, findState(editor).matches[0]!.to)).toBe("Hello");
  });

  it("shows an invalid regular expression and replaces with a group", () => {
    const editor = open("<p>ab</p>");
    editor.commands.openFind();
    editor.commands.setFindOptions({ regex: true });
    editor.commands.setFindQuery("(");
    expect(findState(editor).error).toBe("invalid");
    expect(findState(editor).matches).toHaveLength(0);
    editor.commands.setFindQuery("(a)(b)");
    editor.commands.setFindReplacement("$2$1");
    expect(findState(editor).error).toBeNull();
    expect(findState(editor).matches[0]?.next).toBe("ba");
    expect(editor.commands.replaceCurrent()).toBe(true);
    expect(editor.getText()).toBe("ba");
  });

  it("finds text split by a mark, and text in code, a callout, a table, and columns", () => {
    const editor = open(rich, [...createEditorExtensions(), ...tableExtensions, ...columnsExtensions]);
    editor.commands.openFind();
    for (const query of ["hello", "answer", "callout", "cellword", "leftcol"]) {
      editor.commands.setFindQuery(query);
      expect(findState(editor).matches.length, query).toBeGreaterThan(0);
    }
  });

  it("replaces every match in one undo step", () => {
    const editor = open("<p>aaa</p>");
    editor.commands.openReplace();
    editor.commands.setFindQuery("a");
    editor.commands.setFindReplacement("b");
    expect(findState(editor).matches).toHaveLength(3);
    expect(editor.commands.replaceAll()).toBe(true);
    expect(editor.getText()).toBe("bbb");
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getText()).toBe("aaa");
  });

  it("refuses to replace when the editor is read-only or locked", () => {
    const editor = open();
    editor.setEditable(false);
    editor.commands.openReplace();
    editor.commands.setFindQuery("Hello");
    editor.commands.setFindReplacement("Goodbye");
    expect(editor.commands.replaceCurrent()).toBe(false);
    expect(editor.commands.replaceAll()).toBe(false);
    expect(editor.getText()).toBe("Hello world");
    editor.setEditable(true);
    editor.commands.lockEditor("test");
    expect(editor.commands.replaceCurrent()).toBe(false);
    expect(editor.getText()).toBe("Hello world");
  });

  it("leaves find out when core.findReplace is false", () => {
    const editor = open(doc(p(text("Hello"))), createEditorExtensions({ core: { findReplace: false } }));
    expect(editor.extensionManager.extensions.some((item) => item.name === "findReplace")).toBe(false);
    expect(press(editor, "f", { mod: true })).toBe(false);
  });

  it("opens from Mod-F and Mod-H, and a shortcut override replaces the default", () => {
    const editor = open();
    expect(press(editor, "f", { mod: true })).toBe(true);
    expect(findState(editor).open).toBe(true);
    expect(findState(editor).showReplace).toBe(false);
    expect(press(editor, "f", { mod: true, alt: true })).toBe(true);
    expect(findState(editor).showReplace).toBe(true);
    expect(press(editor, "h", { mod: true })).toBe(true);
    const rebound = open("<p>Hello</p>", createEditorExtensions({ shortcuts: { find: "Mod-Shift-f", replace: false } }));
    expect(press(rebound, "f", { mod: true })).toBe(false);
    expect(press(rebound, "h", { mod: true })).toBe(false);
    expect(press(rebound, "f", { mod: true, shift: true })).toBe(true);
    expect(findState(rebound).open).toBe(true);
  });

  it("restores the caret when the panel closes", () => {
    const editor = open();
    editor.commands.setTextSelection(3);
    editor.commands.openFind();
    editor.commands.setFindQuery("world");
    expect(editor.state.selection.from).not.toBe(3);
    editor.commands.closeFind();
    expect(findState(editor).open).toBe(false);
    expect(editor.state.selection.from).toBe(3);
    expect(editor.state.selection.empty).toBe(true);
  });

  it("moves to the next match and wraps", () => {
    const editor = open("<p>aa</p>");
    editor.commands.openFind();
    editor.commands.setFindQuery("a");
    expect(findState(editor).index).toBe(0);
    editor.commands.findNext();
    expect(findState(editor).index).toBe(1);
    editor.commands.findNext();
    expect(findState(editor).index).toBe(0);
    editor.commands.findPrevious();
    expect(findState(editor).index).toBe(1);
  });

  it("caps the number of matches", () => {
    const editor = open("<p>aaa</p>");
    const scan = searchDocument(editor.state.doc, {
      query: "a",
      replacement: "",
      caseSensitive: false,
      wholeWord: false,
      regex: false,
    }, 2);
    expect(scan.capped).toBe(true);
    expect(scan.matches).toHaveLength(2);
    expect(FIND_MATCH_CAP).toBe(1000);
  });

  it("rescans after an edit once the debounce has passed", async () => {
    const editor = open();
    editor.commands.openFind();
    editor.commands.setFindQuery("Hello");
    expect(findState(editor).matches).toHaveLength(1);
    editor.commands.insertContentAt(1, "x");
    expect(editor.getText()).toBe("xHello world");
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(findState(editor).matches).toHaveLength(1);
    expect(editor.state.doc.textBetween(findState(editor).matches[0]!.from, findState(editor).matches[0]!.to)).toBe("Hello");
  });
});

// Audit 2026-11-15 (FIX_PROGRESS "Round 7 audit", F1–F4).
describe("audit 2026-11-15: find and replace", () => {
  it("F1 does not match across a hard break, so Replace All cannot delete it", () => {
    const editor = open("<p>foo<br>bar</p>");
    editor.commands.openReplace();
    editor.commands.setFindQuery("foobar");
    editor.commands.setFindReplacement("X");
    editor.commands.replaceAll();
    expect(editor.getJSON().content?.[0]?.content?.some((node) => node.type === "hardBreak")).toBe(true);
  });

  it("F2 Replace All replaces every occurrence past the match cap", () => {
    const editor = open(`<p>${"a ".repeat(FIND_MATCH_CAP + 500)}</p>`);
    editor.commands.openReplace();
    editor.commands.setFindQuery("a");
    editor.commands.setFindReplacement("b");
    editor.commands.replaceAll();
    expect(editor.getText()).not.toContain("a");
  });

  it("F3 Replace All skips a match whose text changed since the last scan", () => {
    const editor = open("<p>hello world</p>");
    editor.commands.openReplace();
    editor.commands.setFindQuery("hello");
    editor.commands.setFindReplacement("bye");
    editor.commands.insertContentAt(3, "ZZ");
    editor.commands.replaceAll();
    expect(editor.getText()).toBe("heZZllo world");
  });

  it("F4 $$ in a regex replacement inserts one dollar", () => {
    const editor = open("<p>5</p>");
    editor.commands.openReplace();
    editor.commands.setFindOptions({ regex: true });
    editor.commands.setFindQuery("(\\d)");
    editor.commands.setFindReplacement("$$$1");
    expect(findState(editor).matches[0]?.next).toBe("$5");
  });
});

// Audit 2026-11-15 round 2 (FIX_PROGRESS "Round 8 audit", R5). Fixed; kept as regression tests.
describe("audit round 2: find and replace (known bugs)", () => {
  it("R1 Replace All on 3,000 hits finishes within 750 ms", () => {
    const editor = open(`${"<p>ab</p>".repeat(3000)}`);
    editor.commands.openReplace();
    editor.commands.setFindQuery("ab");
    editor.commands.setFindReplacement("c");
    const start = performance.now();
    editor.commands.replaceAll();
    expect(performance.now() - start).toBeLessThan(750);
    expect(editor.getText()).not.toContain("ab");
  }, 120_000);

  it("R5 Replace skips a whole-word match that became part of a longer word", () => {
    const editor = open("<p>foo bar</p>");
    editor.commands.openReplace();
    editor.commands.setFindOptions({ wholeWord: true });
    editor.commands.setFindQuery("foo");
    editor.commands.setFindReplacement("X");
    editor.commands.insertContentAt(4, "d");
    editor.commands.replaceCurrent();
    expect(editor.getText()).toBe("food bar");
  });
});

// Audit 2026-11-15 round 3 (FIX_PROGRESS "Round 9 audit", V6). Fixed; kept as regression tests.
describe("audit round 3: find and replace", () => {
  it("V6 Replace All keeps the selection on the replaced text", () => {
    const editor = open("<p>foo bar foo</p><p>tail</p>");
    editor.commands.setTextSelection(4);
    editor.commands.openReplace();
    // Typing the query selects the first match, 1–4.
    editor.commands.setFindQuery("foo");
    editor.commands.setFindReplacement("X");
    editor.commands.replaceAll();
    expect(editor.getText({ blockSeparator: "|" })).toBe("X bar X|tail");
    expect([editor.state.selection.from, editor.state.selection.to]).toEqual([1, 2]);
  });

  it("V6 Replace All over many matches maps the selection by hand", () => {
    const editor = open(`<p>start</p>${"<p>ab</p>".repeat(400)}`);
    editor.commands.openReplace();
    editor.commands.setFindQuery("ab");
    editor.commands.setFindReplacement("xyz");
    // The second match: each earlier "ab" grows by one character.
    const second = editor.state.doc.child(2);
    const at = 7 + editor.state.doc.child(1).nodeSize + 1;
    expect(second.textContent).toBe("ab");
    editor.commands.setTextSelection(at + 1);
    editor.commands.replaceAll();
    expect(editor.getText()).not.toContain("ab");
    // Inside a match, so it goes to the end of that match's replacement.
    expect(editor.state.selection.from).toBe(at + 1 + 3);
  });
});
