globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
import { useEffect } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { afterEach, expect, it } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TableHandleMenu } from "@/components/editor/TableHandleMenu";
import { tableExtensions } from "@/components/editor/tableExtensions";
import { editorExtensions } from "@/components/editor/reactExtensions";

afterEach(() => cleanup());

async function mount() {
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
        <TableHandleMenu editor={instance} />
      </TooltipProvider>
    );
  }
  render(<Harness />);
  await waitFor(() => expect(editor).toBeDefined());
  act(() => {
    editor!.chain().focus().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run();
  });
  return editor!;
}

const table = () => document.querySelector(".ProseMirror table") as HTMLTableElement;

/** Hovers a cell, then activates its row or column grip from the keyboard. */
async function openGrip(row: number, col: number, axis: "row" | "column") {
  const cell = table().rows[row]!.cells[col]!;
  fireEvent.mouseOver(cell);
  const grip = screen.getByRole("button", { name: axis === "row" ? "Row options" : "Column options" });
  // Enter or Space on a button arrives as a click with no pointer (detail 0).
  fireEvent.click(grip, { detail: 0 });
  return screen.findByRole("menu");
}

it("inserts a row below from a body row's menu, which has no header toggle", async () => {
  await mount();
  const menu = await openGrip(1, 0, "row");
  expect(screen.queryByRole("menuitemcheckbox", { name: "Header row" })).toBeNull();
  // The Color item's swatch is an aria-hidden "A".
  const names = Array.from(menu.querySelectorAll("[role=menuitem]"), (item) =>
    Array.from(item.childNodes)
      .filter((node) => !(node instanceof Element && node.getAttribute("aria-hidden") === "true"))
      .map((node) => node.textContent)
      .join(""),
  );
  expect(names).toEqual([
    "Color",
    "Insert above",
    "Insert below",
    "Duplicate",
    "Clear contents",
    "Delete row",
  ]);
  fireEvent.click(screen.getByRole("menuitem", { name: "Insert below" }));
  await waitFor(() => expect(table().rows).toHaveLength(4));
  expect(screen.queryByRole("menu")).toBeNull();
});

it("turns the header row off from the first row's menu", async () => {
  await mount();
  await openGrip(0, 0, "row");
  const toggle = screen.getByRole("menuitemcheckbox", { name: "Header row" });
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(toggle);
  await waitFor(() => expect(table().querySelectorAll("th")).toHaveLength(0));
});

it("deletes a column and duplicates one", async () => {
  await mount();
  await openGrip(1, 1, "column");
  fireEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }));
  await waitFor(() => expect(table().rows[0]!.cells).toHaveLength(3));
  await openGrip(1, 2, "column");
  fireEvent.click(screen.getByRole("menuitem", { name: "Delete column" }));
  await waitFor(() => expect(table().rows[0]!.cells).toHaveLength(2));
});

it("Alt+F10 in a cell focuses the row grip, and Escape goes back to the editor", async () => {
  const editor = await mount();
  const view = editor.view.dom;
  fireEvent.keyDown(view, { key: "F10", altKey: true });
  const grip = screen.getByRole("button", { name: "Row options" });
  expect(document.activeElement).toBe(grip);
  fireEvent.keyDown(grip, { key: "Escape" });
  expect(document.activeElement).toBe(view);
});

it("shows no grips while the editor is read-only", async () => {
  const editor = await mount();
  act(() => editor.setEditable(false));
  // The node view reads the editable state when the table updates.
  act(() => {
    editor.view.dispatch(editor.state.tr.setMeta("refresh", true));
  });
  fireEvent.mouseOver(table().rows[1]!.cells[0]!);
  expect(screen.queryByRole("button", { name: "Row options" })).toBeNull();
});
