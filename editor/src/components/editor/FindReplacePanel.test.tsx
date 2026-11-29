const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { Editor as EditorInstance, JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import axe from "axe-core";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { Editor } from "./Editor";

afterEach(() => cleanup());

const toggleDoc: JSONContent = {
  type: "doc",
  content: [
    {
      type: "toggle",
      attrs: { open: false },
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Summary" }] },
        { type: "paragraph", content: [{ type: "text", text: "Hidden gem" }] },
      ],
    },
  ],
};

function ToggleHarness({ onEditor }: { onEditor: (editor: EditorInstance) => void }) {
  const editor = useEditor({ extensions: editorExtensions, content: toggleDoc });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return editor ? <EditorContent editor={editor} /> : null;
}

function PanelHarness({
  dir,
  editable = true,
  onEditor,
}: {
  dir?: "rtl";
  editable?: boolean;
  onEditor: (editor: EditorInstance) => void;
}) {
  const editor = useEditor({ extensions: editorExtensions, content: "<p>Hello</p>", editable });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return (
    <Editor editor={editor} dir={dir}>
      <Editor.Frame>
        <Editor.Content />
      </Editor.Frame>
    </Editor>
  );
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

describe("find panel", () => {
  it("opens a collapsed toggle without writing the document", async () => {
    let editor!: EditorInstance;
    const view = render(<ToggleHarness onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(view.container.querySelector("[data-toggle]")).not.toBeNull());
    const toggle = () => view.container.querySelector<HTMLElement>("[data-toggle]")!;
    expect(toggle().getAttribute("data-open")).toBe("false");
    const before = editor.getJSON();
    editor.commands.openFind();
    editor.commands.setFindQuery("Hidden");
    await waitFor(() => expect(toggle().getAttribute("data-open")).toBe("true"));
    expect(editor.getJSON()).toEqual(before);
  });

  it("shows a regex error, and hides replace while read-only", async () => {
    let editor!: EditorInstance;
    render(<PanelHarness onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(editor).toBeDefined());
    editor.commands.openFind();
    editor.commands.setFindOptions({ regex: true });
    editor.commands.setFindQuery("(");
    expect((await screen.findByRole("alert")).textContent).toBe("Invalid regular expression");
    cleanup();

    let readOnly!: EditorInstance;
    render(<PanelHarness editable={false} onEditor={(instance) => (readOnly = instance)} />);
    await waitFor(() => expect(readOnly).toBeDefined());
    readOnly.commands.openReplace();
    expect(await screen.findByRole("search", { name: "Find" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Replace$/ })).toBeNull();
  });

  it("sits in a right-to-left frame and has no serious axe violations", async () => {
    let editor!: EditorInstance;
    const view = render(<PanelHarness dir="rtl" onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(editor).toBeDefined());
    editor.commands.openFind();
    const panel = await screen.findByRole("search", { name: "Find" });
    expect(panel.closest("[dir='rtl']")).not.toBeNull();
    expect(panel.className).toContain("end-2");
    editor.commands.setFindQuery("Hello");
    await screen.findByText("1 of 1");
    expect(await seriousViolations()).toEqual([]);
    view.unmount();
  });
});
