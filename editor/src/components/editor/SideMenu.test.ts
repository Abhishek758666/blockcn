import type { Editor } from "@tiptap/core";
import { afterEach, expect, it } from "vitest";
import { getTopLevelBlockAt } from "@/editor-core/commands/blockCommands";
import { defaultSideMenuItems, resolveSideMenuItems } from "@/components/editor/SideMenu";
import { createEditor, doc, p, text } from "@/test/editor";

let editor: Editor;

afterEach(() => {
  editor?.destroy();
});

it("exports the default block menu so callers can drop an item", () => {
  editor = createEditor(doc(p(text("Hello"))));
  const block = getTopLevelBlockAt(editor.view, 1);
  const items = defaultSideMenuItems().filter((item) => item.id !== "delete");
  const visible = items.filter((item) => item.when?.(editor, block) ?? true).map((item) => item.id);

  expect(visible).toEqual([
    "turn-into",
    "color",
    "duplicate",
    "copy-link",
    "outline-section",
    "outline-subsection",
  ]);
});

it("hides outline items on a block that cannot be pinned", () => {
  editor = createEditor(doc({ type: "codeBlock", content: [text("const a")] }));
  const block = getTopLevelBlockAt(editor.view, 1);
  const visible = defaultSideMenuItems()
    .filter((item) => item.when?.(editor, block) ?? true)
    .map((item) => item.label);

  expect(visible).toContain("Turn into");
  expect(visible).toContain("Delete");
  expect(visible).not.toContain("Add as section");
});

it("reorders and filters side-menu items", () => {
  editor = createEditor(doc(p(text("Hello"))));
  const block = getTopLevelBlockAt(editor.view, 1);
  const source = defaultSideMenuItems();
  const ordered = resolveSideMenuItems(source, {
    editor,
    block,
    items: ["delete", "duplicate"],
  }).map((item) => item.id);
  expect(ordered).toEqual(["delete", "duplicate"]);
  const filtered = resolveSideMenuItems(source, {
    editor,
    block,
    filterItems: (item) => item.id !== "delete" && item.id !== "color",
  }).map((item) => item.id);
  expect(filtered).not.toContain("delete");
  expect(filtered).not.toContain("color");
  expect(filtered[0]).toBe("turn-into");
});