// P3: right-to-left support.
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor as EditorInstance, JSONContent } from "@tiptap/core";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@/components/editor/Editor";
import { sideMenuPlacement } from "@/components/editor/SideMenu";
import { useEditor } from "@/components/editor/useEditor";
import { columnsExtensions } from "@/components/editor/addons/columns";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { serializeHtmlBody } from "@/lib/export/serialize";

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("dir");
});

function Harness({
  dir,
  content = "<p>שלום עולם</p>",
  extensions = editorExtensions,
  onEditor,
}: {
  dir?: "rtl" | "ltr";
  content?: JSONContent | string;
  extensions?: typeof editorExtensions;
  onEditor: (editor: EditorInstance) => void;
}) {
  const editor = useEditor({ extensions, content });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return (
    <Editor.Root editor={editor} dir={dir}>
      <Editor.Frame>
        <Editor.Content />
        <Editor.Chrome>
          <Editor.SideMenu />
          <Editor.FormattingToolbar />
        </Editor.Chrome>
      </Editor.Frame>
    </Editor.Root>
  );
}

async function mount(props: Omit<Parameters<typeof Harness>[0], "onEditor"> = {}) {
  let editor!: EditorInstance;
  const view = render(<Harness {...props} onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  return { editor, container: view.container };
}

describe("P3: RTL", () => {
  it("Editor.Root dir sets dir on the frame and the editable element", async () => {
    const { editor, container } = await mount({ dir: "rtl" });
    await waitFor(() => expect(editor.view.dom.getAttribute("dir")).toBe("rtl"));
    expect(container.querySelector("[data-editor-frame]")?.getAttribute("dir")).toBe("rtl");
  });

  it("without dir, nothing is forced and the document's direction is inherited", async () => {
    document.documentElement.setAttribute("dir", "rtl");
    const { editor, container } = await mount();
    expect(editor.view.dom.hasAttribute("dir")).toBe(false);
    expect(container.querySelector("[data-editor-frame]")?.hasAttribute("dir")).toBe(false);
  });

  it("turning dir on after mount keeps the editor frame", async () => {
    let editor!: EditorInstance;
    const view = render(<Harness onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(editor).toBeDefined());
    view.rerender(<Harness dir="rtl" onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(view.container.querySelector("[data-editor-frame]")?.getAttribute("dir")).toBe("rtl"));
    expect(editor.isDestroyed).toBe(false);
    expect(editor.view.dom.isConnected).toBe(true);
  });

  it("the gutter uses a logical class", async () => {
    const { container } = await mount();
    const frame = container.querySelector("[data-editor-frame]")!;
    expect(frame.className).toContain("ps-14");
    expect(frame.className).not.toMatch(/\bpl-14\b/);
  });

  it("the drag handle sits on the start side", () => {
    expect(sideMenuPlacement("ltr")).toBe("left-start");
    expect(sideMenuPlacement("rtl")).toBe("right-start");
  });

  it("paragraphs default to text-align: start, not left", async () => {
    const { editor } = await mount({ dir: "rtl" });
    expect(editor.getHTML()).not.toContain("text-align: left");
    // R15: the export spells the default out as start (it follows the document's dir), never left.
    const exported = serializeHtmlBody(editor.getJSON());
    expect(exported).not.toContain("text-align:left");
    expect(exported).toContain("text-align:start");
  });

  it("the toolbar aligns to start/end, with icons that follow the direction", async () => {
    const { editor } = await mount({ dir: "rtl" });
    act(() => {
      editor.commands.focus();
      editor.commands.setTextSelection({ from: 1, to: 4 });
    });
    const end = await screen.findByRole("button", { name: "Align end" });
    expect(screen.getByRole("button", { name: "Align start" }).getAttribute("aria-pressed")).toBe("true");
    // In RTL the end of the line is on the left, so End shows the left-aligned glyph
    // (icon-align-left) and Start the right one.
    expect(end.querySelector("svg")?.getAttribute("class")).toContain("icon-align-left");
    expect(
      screen.getByRole("button", { name: "Align start" }).querySelector("svg")?.getAttribute("class"),
    ).toContain("icon-align-right");
    fireEvent.click(end);
    await waitFor(() => expect(editor.getAttributes("paragraph").textAlign).toBe("end"));
    expect(serializeHtmlBody(editor.getJSON())).toContain("text-align:end");
  });

  it("column resizing by keyboard follows the reading direction", async () => {
    const content = {
      type: "doc",
      content: [
        {
          type: "columns",
          content: [
            { type: "column", attrs: { width: 50 }, content: [{ type: "paragraph" }] },
            { type: "column", attrs: { width: 50 }, content: [{ type: "paragraph" }] },
          ],
        },
      ],
    };
    const { editor, container } = await mount({
      dir: "rtl",
      content,
      extensions: [...editorExtensions, ...columnsExtensions],
    });
    const handle = await waitFor(() => {
      const found = container.querySelector<HTMLElement>(".column-resize");
      expect(found).not.toBeNull();
      return found!;
    });
    // ArrowLeft moves the divider left, which in RTL widens the first (right-hand) column.
    fireEvent.keyDown(handle, { key: "ArrowLeft" });
    const widths = ((editor.getJSON() as JSONContent).content?.[0].content ?? []).map((column) => column.attrs?.width);
    expect(widths).toEqual([55, 45]);
  });

  it("popups take the editor's direction", async () => {
    const { editor } = await mount({ dir: "rtl" });
    act(() => {
      editor.commands.setContent("<p></p>");
      editor.commands.focus();
      editor.commands.insertContent("/");
    });
    await waitFor(() => expect(document.querySelector('[data-slot="slash-menu"]')).not.toBeNull());
    expect(document.querySelector('[data-slot="slash-menu"]')?.closest("[dir]")?.getAttribute("dir")).toBe("rtl");
  });

});
