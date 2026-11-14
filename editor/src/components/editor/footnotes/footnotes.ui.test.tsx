import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { useEditor } from "@tiptap/react";
import axe from "axe-core";
import { useEffect } from "react";
import { afterEach, expect, it } from "vitest";
import { createEditorExtensions } from "../../../editor-core/schema/extensions";
import { Editor } from "../Editor";
import { createFootnoteExtensions } from "./footnotes";

afterEach(() => cleanup());

function Harness({ onEditor }: { onEditor: (editor: EditorInstance) => void }) {
  const editor = useEditor({
    extensions: [...createEditorExtensions(), ...createFootnoteExtensions({ shortcut: false })],
    content: "<p>Hello</p>",
  });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return editor ? (
    <Editor editor={editor}>
      <Editor.Frame>
        <Editor.Content />
      </Editor.Frame>
    </Editor>
  ) : null;
}

it("shows a numbered reference and has no serious axe violations", async () => {
  let editor!: EditorInstance;
  render(<Harness onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeTruthy());
  editor.commands.insertFootnote();
  const reference = await screen.findByRole("button", { name: "Footnote 1" });
  expect(reference.textContent).toBe("1");
  const results = await axe.run(document.body, {
    rules: { "color-contrast": { enabled: false } },
    resultTypes: ["violations"],
  });
  const serious = results.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => violation.id);
  expect(serious).toEqual([]);
});
