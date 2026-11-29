import { useEffect } from "react";

const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;

import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { afterEach, describe, expect, it } from "vitest";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { formatShortcut } from "@/editor-core/commands/shortcuts";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { createEditor, doc, p, text } from "@/test/editor";

const editors: Editor[] = [];

afterEach(() => {
  cleanup();
  for (const editor of editors.splice(0)) editor.destroy();
});

describe("configurable shortcuts", () => {
  it("rebinds duplicate and leaves the old key unbound", () => {
    const editor = createEditor(doc(p(text("hello"))), createEditorExtensions({ shortcuts: { duplicateBlock: "Mod-Shift-d" } }));
    editors.push(editor);
    editor.commands.setTextSelection(2);
    editor.commands.keyboardShortcut("Mod-d");
    expect(editor.getJSON().content).toHaveLength(1);
    expect(editor.commands.keyboardShortcut("Mod-Shift-d")).toBe(true);
    expect(editor.getJSON().content).toHaveLength(2);
  });

  it("disables Alt+F10", () => {
    const editor = createEditor(doc(p(text("hello"))), createEditorExtensions({ shortcuts: { focusToolbar: false } }));
    editors.push(editor);
    editor.commands.setTextSelection({ from: 1, to: 6 });
    const before = editor.storage.editorCommands.toolbarFocusRequest;
    editor.commands.keyboardShortcut("Alt-F10");
    expect(editor.storage.editorCommands.toolbarFocusRequest).toBe(before);
    expect(editor.commands.focusToolbar()).toBe(true);
    expect(editor.storage.editorCommands.toolbarFocusRequest).toBe(before + 1);
  });
});

function ToolbarHarness({ onEditor }: { onEditor: (editor: Editor) => void }) {
  const editor = useEditor({
    extensions: createEditorExtensions({ shortcuts: { bold: "Mod-Shift-b" } }),
    content: "<p>Hello world</p>",
  });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  if (!editor) return null;
  return (
    <>
      <EditorContent editor={editor} />
      <FormattingToolbar editor={editor} />
    </>
  );
}

it("shows the configured shortcut on the bold tooltip", async () => {
  let editor: Editor | undefined;
  const { unmount } = render(<ToolbarHarness onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  editors.push(editor!);
  editor!.commands.focus();
  editor!.commands.setTextSelection({ from: 1, to: 6 });
  const bold = await screen.findByRole("button", { name: "Bold" });
  // The shortcut is in the button's tooltip, which opens on keyboard focus.
  act(() => bold.focus());
  const tooltip = await screen.findByRole("tooltip");
  expect(tooltip.textContent).toBe(`Bold${formatShortcut("Mod-Shift-b")}`);
  unmount();
});
