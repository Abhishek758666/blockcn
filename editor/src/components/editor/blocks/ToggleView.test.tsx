const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import type { Editor, JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { editorExtensions } from "@/components/editor/reactExtensions";

afterEach(() => cleanup());

const content: JSONContent = {
  type: "doc",
  content: [
    {
      type: "toggle",
      attrs: { open: true },
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Summary" }] },
        { type: "paragraph", content: [{ type: "text", text: "Hidden" }] },
      ],
    },
  ],
};

function Harness({ onEditor }: { onEditor: (editor: Editor) => void }) {
  const editor = useEditor({ extensions: editorExtensions, content });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return editor ? <EditorContent editor={editor} /> : null;
}

async function mount() {
  let editor!: Editor;
  const view = render(<Harness onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(view.container.querySelector(".toggle-chevron")).not.toBeNull());
  const toggle = () => view.container.querySelector<HTMLElement>(".toggle")!;
  const chevron = () => view.container.querySelector<HTMLButtonElement>(".toggle-chevron")!;
  return { editor, toggle, chevron };
}

describe("toggle open state is local view state", () => {
  it("collapsing does not change the document, add an undo step or dispatch a doc change", async () => {
    const { editor, toggle, chevron } = await mount();
    const before = editor.getJSON();
    let docChanges = 0;
    editor.on("transaction", ({ transaction }) => {
      if (transaction.docChanged) docChanges += 1;
    });

    fireEvent.click(chevron());
    await waitFor(() => expect(toggle().dataset.open).toBe("false"));
    expect(chevron().getAttribute("aria-expanded")).toBe("false");
    expect(chevron().getAttribute("aria-controls")).toBe(document.querySelector(".toggle-body")?.id);
    expect(editor.getJSON()).toEqual(before);
    expect(docChanges).toBe(0);
    expect(editor.can().undo()).toBe(false);
  });

  it("works while the editor is locked", async () => {
    const { editor, toggle, chevron } = await mount();
    editor.commands.lockEditor("ai");
    fireEvent.click(chevron());
    await waitFor(() => expect(toggle().dataset.open).toBe("false"));
    fireEvent.click(chevron());
    await waitFor(() => expect(toggle().dataset.open).toBe("true"));
  });

  it("keeps the local state across unrelated edits, and follows the open attribute when it changes", async () => {
    const { editor, toggle, chevron } = await mount();
    fireEvent.click(chevron());
    await waitFor(() => expect(toggle().dataset.open).toBe("false"));
    editor.commands.insertContentAt(editor.state.doc.content.size, { type: "paragraph", content: [{ type: "text", text: "x" }] });
    await waitFor(() => expect(toggle().dataset.open).toBe("false"));

    // setToggleOpen edits the document default (e.g. for export); the view follows it.
    editor.commands.setTextSelection(3);
    editor.commands.setToggleOpen(true);
    await waitFor(() => expect(toggle().dataset.open).toBe("true"));
  });
});
