const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor as EditorInstance } from "@tiptap/core";
import axe from "axe-core";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@/components/editor/Editor";
import { useEditor } from "@/components/editor/useEditor";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { CommentsSidebar } from "../comments/CommentsSidebar";
import { createCommentExtensions } from "../comments/comments";
import { SuggestionCards } from "./SuggestionCards";
import { SuggestionModeToggle } from "./SuggestionModeToggle";
import { createSuggestionExtensions } from "./suggestionExtension";

afterEach(() => cleanup());

function Harness({ onEditor }: { onEditor: (editor: EditorInstance) => void }) {
  const editor = useEditor({
    extensions: [...editorExtensions, ...createSuggestionExtensions({ getCurrentUser: () => ({ id: "ada", name: "Ada" }) })],
    content: "<p>Hello</p>",
  });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return (
    <Editor editor={editor}>
      <SuggestionModeToggle />
      <SuggestionCards />
    </Editor>
  );
}

describe("suggestion controls", () => {
  it("accepts a suggestion from the card and has no serious axe violations", async () => {
    let editor!: EditorInstance;
    render(<Harness onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(editor).toBeDefined());
    fireEvent.click(screen.getByRole("button", { name: "Suggesting" }));
    editor.commands.insertContentAt(6, "!");
    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    await waitFor(() => expect(editor.getText()).toBe("Hello!"));
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
    const results = await axe.run(document.body, {
      rules: { "color-contrast": { enabled: false } },
      resultTypes: ["violations"],
    });
    const serious = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
    expect(serious).toEqual([]);
  });

  it("lists comments and suggestions on their own tabs", async () => {
    let editor!: EditorInstance;
    function Both({ onEditor }: { onEditor: (editor: EditorInstance) => void }) {
      const current = useEditor({
        extensions: [
          ...editorExtensions,
          ...createCommentExtensions({ getCurrentUser: () => ({ id: "ada", name: "Ada" }) }),
          ...createSuggestionExtensions({ getCurrentUser: () => ({ id: "ada", name: "Ada" }) }),
        ],
        content: "<p>Hello</p>",
      });
      useEffect(() => {
        if (current) onEditor(current);
      }, [current, onEditor]);
      return (
        <Editor editor={current}>
          <CommentsSidebar />
        </Editor>
      );
    }
    render(<Both onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(editor).toBeDefined());
    expect(screen.getByRole("tab", { name: "Comments", selected: true })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Suggestions" })).toBeTruthy();
    expect(screen.getByText("No comments yet. Select text and press Comment.")).toBeTruthy();
    expect(screen.queryByText("No suggestions.")).toBeNull();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Suggestions" }));
    expect(await screen.findByText("No suggestions.")).toBeTruthy();
    expect(screen.queryByText("No comments yet. Select text and press Comment.")).toBeNull();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Comments" }));
    expect(await screen.findByText("No comments yet. Select text and press Comment.")).toBeTruthy();
  });
});
