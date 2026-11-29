globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
import { useEffect, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { afterEach, expect, it } from "vitest";
import { Pin } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TableToolbar } from "@/components/editor/TableToolbar";
import { tableExtensions } from "@/components/editor/tableExtensions";
import { editorExtensions } from "@/components/editor/reactExtensions";

afterEach(() => cleanup());

function mount(ui: (editor: Editor) => ReactNode) {
  let editor: Editor | undefined;
  function Harness() {
    const instance = useEditor({
      extensions: [...editorExtensions, ...tableExtensions],
      content: "<p>Hello</p>",
    });
    useEffect(() => {
      if (instance) editor = instance;
    }, [instance]);
    if (!instance) return null;
    return (
      <TooltipProvider>
        <EditorContent editor={instance} />
        {ui(instance)}
      </TooltipProvider>
    );
  }
  const view = render(<Harness />);
  return {
    view,
    ready: async () => {
      await waitFor(() => expect(editor).toBeDefined());
      editor!.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: false }).run();
      return editor!;
    },
  };
}

it("reorders and filters table toolbar controls", async () => {
  const { view, ready } = mount((editor) => (
    <TableToolbar editor={editor} items={["deleteTable", "addRow"]} />
  ));
  await ready();
  const buttons = await screen.findAllByRole("button");
  expect(
    buttons.filter((button) => button.hasAttribute("data-toolbar-item")).map((button) => button.getAttribute("aria-label")),
  ).toEqual(["Delete table", "Add row"]);
  view.unmount();

  const filtered = mount((editor) => (
    <TableToolbar editor={editor} filter={(id) => id !== "deleteTable"} />
  ));
  await filtered.ready();
  await screen.findByRole("button", { name: "Add column" });
  expect(screen.queryByRole("button", { name: "Delete table" })).toBeNull();
  filtered.view.unmount();
});

it("a custom table button takes part in roving focus", async () => {
  const { view, ready } = mount((editor) => (
    <TableToolbar editor={editor}>
      <TableToolbar.AddColumn />
      <TableToolbar.Button label="Pin" onClick={() => {}}>
        <Pin className="size-4" />
      </TableToolbar.Button>
    </TableToolbar>
  ));
  const editor = await ready();
  const add = await screen.findByRole("button", { name: "Add column" });
  const pin = screen.getByRole("button", { name: "Pin" });
  await waitFor(() => expect(add.tabIndex).toBe(0));
  fireEvent.keyDown(add, { key: "ArrowRight" });
  expect(document.activeElement).toBe(pin);
  editor.destroy();
  view.unmount();
});
