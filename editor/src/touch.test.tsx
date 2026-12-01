// P4: touch devices (pointer: coarse).
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Editor } from "@/components/editor/Editor";
import { useEditor } from "@/components/editor/useEditor";
import { editorExtensions } from "@/components/editor/reactExtensions";

function mockPointer(coarse: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("coarse") ? coarse : false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

const original = window.matchMedia;
beforeEach(() => mockPointer(true));
afterEach(() => {
  cleanup();
  window.matchMedia = original;
});

function Harness({ onEditor }: { onEditor: (editor: EditorInstance) => void }) {
  const editor = useEditor({ extensions: editorExtensions, content: "<p>one</p><p>two</p><p>three</p>" });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return (
    <Editor.Root editor={editor}>
      <Editor.Frame>
        <Editor.Content />
        <Editor.Chrome />
      </Editor.Frame>
    </Editor.Root>
  );
}

async function mount() {
  let editor!: EditorInstance;
  const view = render(<Harness onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  return { editor, container: view.container };
}

describe("P4: touch", () => {
  it("shows the block handle for the caret's block, without hover, with 44px-tall targets that fit the gutter", async () => {
    const { editor, container } = await mount();
    act(() => {
      editor.commands.focus();
      editor.commands.setTextSelection(7); // in "two"
    });
    const handle = await waitFor(() => {
      const found = container.querySelector<HTMLElement>(".drag-handle-touch");
      expect(found).not.toBeNull();
      return found!;
    });
    const buttons = handle.querySelectorAll("button[aria-label]");
    expect(buttons.length).toBeGreaterThanOrEqual(2);
    // 44px tall, 28px wide: two of them fill the 56px start gutter (the e2e phone spec measures it).
    for (const button of buttons) {
      expect(button.className).toContain("h-11");
      expect(button.className).toContain("w-7");
    }
    expect(screen.getByRole("button", { name: "Open block menu / drag to reorder" })).toBeTruthy();
  });

  it("the handle follows the caret to another block, and opens that block's menu", async () => {
    const { editor, container } = await mount();
    act(() => {
      editor.commands.focus();
      editor.commands.setTextSelection(13); // in "three"
    });
    await waitFor(() => expect(container.querySelector(".drag-handle-touch")).not.toBeNull());
    act(() => {
      screen.getByRole("button", { name: "Open block menu / drag to reorder" }).click();
    });
    act(() => {
      screen.getByRole("menuitem", { name: "Duplicate" }).click();
    });
    expect(editor.getText({ blockSeparator: "|" })).toBe("one|two|three|three");
  });

  it("a fine pointer keeps the hover drag handle", async () => {
    mockPointer(false);
    const { container } = await mount();
    expect(container.querySelector(".drag-handle-touch")).toBeNull();
  });

  it("popups and the bubble toolbar are capped to the viewport", async () => {
    const { editor } = await mount();
    act(() => {
      editor.commands.setContent("<p></p>");
      editor.commands.focus();
      editor.commands.insertContent("/");
    });
    await waitFor(() => expect(document.querySelector('[data-slot="slash-menu"]')).not.toBeNull());
    const root = document.querySelector<HTMLElement>('[data-slot="slash-menu"]')!;
    expect(root.className).toContain("max-w-[calc(100vw-16px)]");
    expect(root.closest(".blockcn-popup")).not.toBeNull();

    act(() => {
      editor.commands.setContent("<p>Hello world</p>");
      editor.commands.setTextSelection({ from: 1, to: 6 });
    });
    const bold = await screen.findByRole("button", { name: "Bold" });
    const toolbar = bold.closest("[role=toolbar]")!.parentElement!;
    expect(toolbar.className).toContain("overflow-x-auto");
    expect(toolbar.className).toContain("max-w-[calc(100vw-16px)]");
  });
});
