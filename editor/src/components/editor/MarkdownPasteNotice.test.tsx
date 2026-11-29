import { Slice } from "@tiptap/pm/model";
import type { Editor as EditorInstance } from "@tiptap/core";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@/components/editor/Editor";
import { MarkdownPasteNotice } from "@/components/editor/MarkdownPasteNotice";
import { createEditor, doc, p } from "@/test/editor";

afterEach(() => cleanup());

const GROCERIES = "Groceries:\n- note: remember milk\n- eggs";

function paste(editor: EditorInstance, plain: string) {
  const data = {
    files: [],
    types: ["text/plain"],
    getData: (type: string) => (type === "text/plain" ? plain : ""),
  } as unknown as DataTransfer;
  return (
    editor.view.someProp("handlePaste", (handler) =>
      handler(editor.view, { clipboardData: data } as ClipboardEvent, Slice.empty),
    ) ?? false
  );
}

describe("MarkdownPasteNotice", () => {
  it("announces an ambiguous paste and converts it from a keyboard-reachable button", () => {
    const editor = createEditor(doc(p()));
    editor.commands.focus("end");
    render(
      <Editor editor={editor}>
        <MarkdownPasteNotice />
      </Editor>,
    );
    act(() => {
      paste(editor, GROCERIES);
    });

    const live = document.querySelector("[data-markdown-paste-live]");
    expect(live).not.toBeNull();
    expect(live!.getAttribute("aria-live")).toBe("polite");
    expect(live!.textContent).toContain("Paste as Markdown");

    const convert = screen.getByRole("button", { name: "Paste as Markdown" });
    expect(convert.tabIndex).toBeGreaterThanOrEqual(0);
    convert.focus();
    expect(document.activeElement).toBe(convert);

    fireEvent.click(convert);
    expect(editor.getJSON().content?.some((node) => node.type === "bulletList")).toBe(true);
    expect(screen.queryByRole("button", { name: "Paste as Markdown" })).toBeNull();

    editor.commands.undo();
    expect(editor.getJSON().content?.some((node) => node.type === "bulletList")).toBe(false);
    expect(editor.getText()).toContain("remember milk");
    editor.destroy();
  });
});