const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { Editor, JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect } from "react";
import { afterEach, expect, it } from "vitest";
import { editorExtensions } from "@/components/editor/reactExtensions";

afterEach(() => cleanup());

const content: JSONContent = {
  type: "doc",
  content: [{ type: "callout", attrs: { emoji: "🔥", color: "blue" }, content: [{ type: "paragraph", content: [{ type: "text", text: "Note" }] }] }],
};

function Harness({ editable, onEditor }: { editable: boolean; onEditor: (editor: Editor) => void }) {
  const editor = useEditor({ extensions: editorExtensions, content, editable });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return editor ? <EditorContent editor={editor} /> : null;
}

async function mount(editable: boolean) {
  let editor!: Editor;
  const view = render(<Harness editable={editable} onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(view.container.querySelector(".callout-icon-trigger")).not.toBeNull());
  const trigger = () => view.container.querySelector(".callout-icon-trigger")!;
  const dot = () => view.container.querySelector(".callout-color-dot");
  return { editor, trigger, dot };
}

// Audit 2026-11-15 round 3 (FIX_PROGRESS "Round 9 audit", N3).
it("N3 a read-only callout shows its emoji but no icon or colour menu", async () => {
  const { trigger, dot } = await mount(false);
  expect(trigger().tagName).toBe("SPAN");
  expect(trigger().textContent).toBe("🔥");
  expect(dot()).toBeNull();
});

it("N3 the menus come and go with setEditable and the editor lock", async () => {
  const { editor, trigger, dot } = await mount(true);
  expect(trigger().tagName).toBe("BUTTON");
  expect(dot()).not.toBeNull();
  act(() => editor.setEditable(false));
  await waitFor(() => expect(dot()).toBeNull());
  expect(trigger().tagName).toBe("SPAN");
  act(() => editor.setEditable(true));
  await waitFor(() => expect(dot()).not.toBeNull());
  act(() => {
    editor.commands.lockEditor("test");
  });
  await waitFor(() => expect(dot()).toBeNull());
});
