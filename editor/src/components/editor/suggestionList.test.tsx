const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { mentionExtensions } from "@/components/editor/addons/mentions";
import { editorExtensions } from "@/components/editor/reactExtensions";

afterEach(() => cleanup());

function Harness({ onEditor }: { onEditor: (editor: Editor) => void }) {
  const editor = useEditor({ extensions: [...editorExtensions, ...mentionExtensions], content: "<p></p>" });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return editor ? <EditorContent editor={editor} /> : null;
}

async function mount() {
  let editor!: Editor;
  render(<Harness onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  return editor;
}

/** Types like a user, so the suggestion plugins see text input. */
function type(editor: Editor, value: string) {
  for (const char of value) {
    const { from, to } = editor.state.selection;
    const handled = editor.view.someProp("handleTextInput", (handler) =>
      handler(editor.view, from, to, char, () => editor.state.tr.insertText(char, from, to)),
    );
    if (!handled) editor.view.dispatch(editor.state.tr.insertText(char, from, to));
  }
}

function press(editor: Editor, key: string) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  act(() => {
    editor.view.dom.dispatchEvent(event);
  });
}

describe("B3: Enter in an empty suggestion popup", () => {
  it("@mention with no matches: Enter reaches the editor (new paragraph) and the popup closes", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.focus();
      type(editor, "@zzzz");
    });
    await waitFor(() => expect(document.querySelector(".suggestion-list")?.textContent).toBe("No matches"));
    press(editor, "Enter");
    expect(editor.state.doc.childCount).toBe(2);
    await waitFor(() => expect(document.querySelector(".suggestion-list")).toBeNull());
  });

  it("slash menu with no matches: Enter reaches the editor", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.focus();
      type(editor, "/qqqqqq");
    });
    await waitFor(() => expect(document.body.textContent).toContain("No matching blocks"));
    press(editor, "Enter");
    expect(editor.state.doc.childCount).toBe(2);
    await waitFor(() => expect(document.body.textContent).not.toContain("No matching blocks"));
  });
});
