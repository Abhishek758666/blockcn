import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { mathExtensions } from "@/components/editor/addons/math";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { createEditor, doc, p } from "@/test/editor";
import { typeText } from "./typeText";

const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function open(extensions = createEditorExtensions()) {
  const editor = createEditor(doc(p()), extensions);
  editors.push(editor);
  editor.commands.focus("end");
  return editor;
}

function child(editor: Editor): JSONContent {
  return editor.getJSON().content?.[0] ?? {};
}

describe("markdown input", () => {
  it("turns # into a heading and one undo restores the typed text", () => {
    const editor = open();
    typeText(editor, "# ");
    expect(child(editor).type).toBe("heading");
    expect(child(editor).attrs).toMatchObject({ level: 1 });
    editor.commands.undo();
    expect(child(editor).type).toBe("paragraph");
    expect(editor.getText()).toBe("# ");
  });

  it.each([
    ["## ", 2],
    ["### ", 3],
    ["#### ", 4],
  ])("turns %s into heading level %s", (typed, level) => {
    const editor = open();
    typeText(editor, typed);
    expect(child(editor).type).toBe("heading");
    expect(child(editor).attrs).toMatchObject({ level });
  });

  it("leaves ##### as text when headings stop at level 4", () => {
    const editor = open();
    typeText(editor, "##### ");
    expect(child(editor).type).toBe("paragraph");
    expect(editor.getText()).toBe("##### ");
  });

  it("turns ###### into a heading when that level is enabled", () => {
    const editor = open(createEditorExtensions({ core: { heading: { levels: [1, 2, 3, 4, 5, 6] } } }));
    typeText(editor, "###### ");
    expect(child(editor).attrs).toMatchObject({ level: 6 });
  });

  it("does not add a heading rule when headings are off", () => {
    const editor = open(createEditorExtensions({ core: { heading: false } }));
    typeText(editor, "# ");
    expect(child(editor).type).toBe("paragraph");
    expect(editor.getText()).toBe("# ");
  });

  it.each(["- ", "* "])("turns %s into a bullet list", (typed) => {
    const editor = open();
    typeText(editor, typed);
    expect(child(editor).type).toBe("bulletList");
  });

  it("turns 1. into an ordered list", () => {
    const editor = open();
    typeText(editor, "1. ");
    expect(child(editor).type).toBe("orderedList");
  });

  it("turns > into a quote", () => {
    const editor = open();
    typeText(editor, "> ");
    expect(child(editor).type).toBe("blockquote");
  });

  it("turns [] and [x] into a task", () => {
    const openTask = open();
    typeText(openTask, "[] ");
    expect(child(openTask).type).toBe("taskList");
    expect(openTask.state.doc.firstChild?.firstChild?.attrs.checked).toBe(false);

    const done = open();
    typeText(done, "[x] ");
    expect(done.state.doc.firstChild?.firstChild?.attrs.checked).toBe(true);
  });

  it("turns --- into a divider", () => {
    const editor = open();
    typeText(editor, "---");
    expect(child(editor).type).toBe("horizontalRule");
  });

  it("turns a fence with a language into a code block", () => {
    const editor = open();
    typeText(editor, "```js ");
    expect(child(editor).type).toBe("codeBlock");
    expect(child(editor).attrs).toMatchObject({ language: "js" });
  });

  it("turns $$ into a math block and $x$ into inline math when math is installed", () => {
    const editor = open([...createEditorExtensions(), ...mathExtensions]);
    typeText(editor, "$$ ");
    expect(child(editor).type).toBe("blockMath");
    editor.commands.undo();
    expect(editor.getText()).toBe("$$ ");

    const inline = open([...createEditorExtensions(), ...mathExtensions]);
    typeText(inline, "$E=mc^2$");
    expect(inline.state.doc.firstChild?.firstChild?.type.name).toBe("inlineMath");
    expect(inline.state.doc.firstChild?.firstChild?.attrs.latex).toBe("E=mc^2");
  });

  it("leaves $$ as text when math is not installed", () => {
    const editor = open();
    typeText(editor, "$$ ");
    expect(child(editor).type).toBe("paragraph");
    expect(editor.getText()).toBe("$$ ");
  });
});
