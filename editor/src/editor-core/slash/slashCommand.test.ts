import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { Pilcrow } from "lucide-react";
import { createEditorExtensions } from "../schema/extensions";
import { slashItems } from "./SlashCommand";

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
          icon: Pilcrow,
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
