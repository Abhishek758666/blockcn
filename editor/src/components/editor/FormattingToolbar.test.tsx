import { useEffect } from "react";

// jsdom's Range has no layout APIs. ProseMirror calls them while scrolling
// the selection into view and while the bubble menu measures its anchor.
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { afterEach, expect, it } from "vitest";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { editorExtensions } from "@/editor-core/schema/extensions";

afterEach(() => {
  cleanup();
});

function Harness({ onEditor }: { onEditor: (editor: Editor) => void }) {
  const editor = useEditor({
    extensions: editorExtensions,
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

it("shows Bold as pressed without moving the selection", async () => {
  let editor: Editor | undefined;
  const onEditor = (instance: Editor) => {
    editor = instance;
  };

  const { unmount } = render(<Harness onEditor={onEditor} />);

  await waitFor(() => {
    expect(editor).toBeDefined();
  });

  editor!.commands.focus();
  editor!.commands.setTextSelection({ from: 1, to: 6 });

  const bold = await screen.findByRole("button", { name: "Bold" });
  const { from, to } = editor!.state.selection;

  fireEvent.mouseDown(bold);
  fireEvent.click(bold);

  await waitFor(() => {
    expect(bold.getAttribute("aria-pressed")).toBe("true");
  });
  expect(editor!.state.selection.from).toBe(from);
  expect(editor!.state.selection.to).toBe(to);
  expect(editor!.isActive("bold")).toBe(true);

  unmount();
  editor!.destroy();
});
