import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { createEditorExtensions } from "../schema/extensions";
import { slashItems, slashQueryAllowed } from "./SlashCommand";

const editors: Editor[] = [];

function open() {
  const editor = new Editor({ extensions: createEditorExtensions(), content: { type: "doc", content: [{ type: "paragraph" }] } });
  editors.push(editor);
  return editor;
}

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

describe("slash menu runtime", () => {
  it("adds a category without rebuilding the editor and can filter it back out", () => {
    const editor = open();
    editor.commands.addSlashCategory({
      id: "notes",
      title: "Notes",
      items: [
        {
          id: "note",
          type: "note",
          label: "Note",
          description: "A short aside",
          keywords: ["note"],
          icon: "paragraph",
          category: "notes",
          command: () => {},
        },
      ],
    });
    expect(slashItems(editor, "note").map((item) => item.id)).toContain("note");
    editor.commands.setSlashMenu({
      filterItems: (items) => items.filter((item) => item.id !== "note"),
      emptyState: "Nothing here",
    });
    expect(slashItems(editor, "note").map((item) => item.id)).not.toContain("note");
    expect(editor.storage.slashCommand.emptyState).toBe("Nothing here");
  });
});

describe("slash queries with spaces", () => {
  it("keeps the menu open for item labels with spaces and finds them first", () => {
    const editor = open();
    expect(slashQueryAllowed(editor, "heading 2")).toBe(true);
    expect(slashItems(editor, "heading 2")[0]?.id).toBe("heading2");
    expect(slashQueryAllowed(editor, "heading ")).toBe(true);
    expect(slashQueryAllowed(editor, "code")).toBe(true);
  });

  it("closes on a slash followed by a space, on two spaces, and when a spaced query matches nothing", () => {
    const editor = open();
    expect(slashQueryAllowed(editor, " to insert")).toBe(false);
    expect(slashQueryAllowed(editor, "heading  2")).toBe(false);
    expect(slashQueryAllowed(editor, "code is great")).toBe(false);
  });

  it("leaves a query without spaces open even with no matches, as before", () => {
    expect(slashQueryAllowed(open(), "zzzz")).toBe(true);
  });
});
