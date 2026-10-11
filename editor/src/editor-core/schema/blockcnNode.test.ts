import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import {
  defineBlockcnNode,
  shouldShowTextToolbar,
  type BlockcnStorage,
} from "@/editor-core/schema/blockcnNode";
import { editorExtensions } from "@/editor-core/schema/extensions";
import { createEditor, doc, p, text } from "@/test/editor";

let editor: Editor;

afterEach(() => {
  editor?.destroy();
});

function hideFlag(current: Editor, name: string) {
  const extension = current.extensionManager.extensions.find((item) => item.name === name);
  return (extension?.storage as BlockcnStorage | undefined)?.blockcn?.hideTextToolbar;
}

const inlineBlock = (name: string, hideTextToolbar?: boolean) =>
  defineBlockcnNode({
    name,
    group: "block",
    content: "inline*",
    ...(hideTextToolbar ? { blockcn: { hideTextToolbar: true } } : {}),
    parseHTML: () => [{ tag: `div[data-type="${name}"]` }],
    renderHTML: () => ["div", { "data-type": name }, 0],
  });

describe("text toolbar visibility", () => {
  it("reads hideTextToolbar from node storage", () => {
    editor = createEditor(doc(p(text("Hello"))));

    expect(hideFlag(editor, "codeBlock")).toBe(true);
    expect(hideFlag(editor, "image")).toBe(true);
    expect(hideFlag(editor, "videoBlock")).toBe(true);
    expect(hideFlag(editor, "audioBlock")).toBe(true);
    expect(hideFlag(editor, "fileBlock")).toBe(true);
    expect(hideFlag(editor, "linkBlock")).toBe(true);
    expect(hideFlag(editor, "excalidrawBlock")).toBe(true);
    expect(hideFlag(editor, "paragraph")).toBeUndefined();
  });

  it("hides the toolbar for a text selection inside a flagged node", () => {
    editor = createEditor(doc({ type: "codeBlock", content: [text("const a = 1")] }));
    editor.commands.setTextSelection({ from: 1, to: 6 });

    expect(editor.isActive("codeBlock")).toBe(true);
    expect(shouldShowTextToolbar({ editor, state: editor.state })).toBe(false);
  });

  it("shows the toolbar for a paragraph selection", () => {
    editor = createEditor(doc(p(text("Hello"))));
    editor.commands.setTextSelection({ from: 1, to: 4 });

    expect(shouldShowTextToolbar({ editor, state: editor.state })).toBe(true);
  });

  it("lets a custom node opt in without the toolbar knowing its name", () => {
    const callout = inlineBlock("callout", true);
    const note = inlineBlock("note");
    const content = (type: string): JSONContent => doc({ type, content: [text("Hello")] });

    editor = createEditor(content("callout"), [...editorExtensions, callout]);
    editor.commands.setTextSelection({ from: 1, to: 4 });
    expect(shouldShowTextToolbar({ editor, state: editor.state })).toBe(false);
    editor.destroy();

    editor = createEditor(content("note"), [...editorExtensions, note]);
    editor.commands.setTextSelection({ from: 1, to: 4 });
    expect(shouldShowTextToolbar({ editor, state: editor.state })).toBe(true);
  });
});
