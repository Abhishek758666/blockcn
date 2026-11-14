import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { useEditor } from "@tiptap/react";
import axe from "axe-core";
import { useEffect } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { createEditorExtensions } from "../../../editor-core/schema/extensions";
import { Editor } from "../Editor";
import { createPageExtensions } from "./pages";

afterEach(() => cleanup());

function Harness({
  onEditor,
  onNavigate,
  fetchPages = () => [],
}: {
  onEditor: (editor: EditorInstance) => void;
  onNavigate: (id: string) => void;
  fetchPages?: (query: string) => { id: string; title: string; icon?: string }[];
}) {
  const editor = useEditor({
    extensions: [...createEditorExtensions(), ...createPageExtensions({ fetchPages, onNavigate })],
    content: "<p></p>",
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

it("opens the page the chip names and has no serious axe violations", async () => {
  const onNavigate = vi.fn();
  let editor!: EditorInstance;
  render(<Harness onEditor={(instance) => (editor = instance)} onNavigate={onNavigate} />);
  await waitFor(() => expect(editor).toBeTruthy());
  editor.commands.insertContent({ type: "pageMention", attrs: { id: "welcome", title: "Welcome", icon: "📄" } });
  const button = await screen.findByRole("button", { name: "Open Welcome" });
  fireEvent.click(button);
  expect(onNavigate).toHaveBeenCalledWith("welcome");
  const results = await axe.run(document.body, {
    rules: { "color-contrast": { enabled: false } },
    resultTypes: ["violations"],
  });
  const serious = results.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => violation.id);
  expect(serious).toEqual([]);
});

it("shows the page list after [[", async () => {
  let editor!: EditorInstance;
  render(
    <Harness
      onEditor={(instance) => (editor = instance)}
      onNavigate={() => {}}
      fetchPages={(query) => (query.toLowerCase().includes("wel") ? [{ id: "welcome", title: "Welcome", icon: "📄" }] : [])}
    />,
  );
  await waitFor(() => expect(editor).toBeTruthy());
  editor.commands.insertContent("[[Wel");
  expect((await screen.findByRole("option", { name: /Welcome/ })).textContent).toContain("Welcome");
  expect(screen.getByRole("listbox", { name: "Pages" })).toBeTruthy();
});
