import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { useEditor } from "@tiptap/react";
import axe from "axe-core";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { Editor } from "./Editor";

afterEach(() => cleanup());

function Harness({
  dir,
  onEditor,
}: {
  dir?: "rtl";
  onEditor: (editor: EditorInstance) => void;
}) {
  const editor = useEditor({
    extensions: createEditorExtensions(),
    content: "<p>Hello world</p>",
  });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return editor ? (
    <Editor editor={editor} dir={dir}>
      <Editor.Frame>
        <Editor.Stats />
      </Editor.Frame>
    </Editor>
  ) : null;
}

async function seriousViolations(): Promise<string[]> {
  const results = await axe.run(document.body, {
    rules: { "color-contrast": { enabled: false } },
    resultTypes: ["violations"],
  });
  return results.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")}`));
}

describe("document stats footer", () => {
  it("shows the document count and the selection count", async () => {
    let editor!: EditorInstance;
    render(<Harness onEditor={(instance) => (editor = instance)} />);
    const footer = await screen.findByText("2 words");
    expect(footer.closest("[data-blockcn-stats]")?.textContent).toContain("11 characters");
    editor.commands.setTextSelection({ from: 1, to: 6 });
    await waitFor(() => expect(screen.getByText("1 words selected")).toBeTruthy());
  });

  it("uses logical spacing in a right-to-left page and has no serious axe violations", async () => {
    let editor!: EditorInstance;
    render(<Harness dir="rtl" onEditor={(instance) => (editor = instance)} />);
    const footer = (await screen.findByText("2 words")).closest("[data-blockcn-stats]") as HTMLElement;
    expect(footer.closest("[dir='rtl']")).not.toBeNull();
    expect(footer.className).toContain("gap-x-3");
    expect(footer.className).not.toMatch(/\b(ml|mr|left|right)-/);
    expect(editor).toBeDefined();
    expect(await seriousViolations()).toEqual([]);
  });
});
