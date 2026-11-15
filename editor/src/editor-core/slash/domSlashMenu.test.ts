import { describe, expect, it } from "vitest";
import type { Editor } from "@tiptap/core";
import { domSlashMenu } from "./domSlashMenu";
import type { SlashItem } from "./items";

function item(id: string, label: string): SlashItem {
  return {
    id,
    type: id,
    label,
    description: "",
    keywords: [],
    icon: id,
    category: "basic",
    command: () => {},
  };
}

describe("domSlashMenu", () => {
  it("moves the selection with the arrow keys and runs the highlighted item", () => {
    const chosen: string[] = [];
    const anchor = document.createElement("div");
    document.body.appendChild(anchor);
    const editor = { isDestroyed: false, view: { dom: document.createElement("div") } } as unknown as Editor;
    const view = domSlashMenu(
      {
        categories: [],
        items: [item("paragraph", "Paragraph"), item("heading1", "Heading 1")],
        query: "",
        command: (entry) => chosen.push(entry.id),
        editor,
        noResults: "No matching blocks",
        listLabel: "Blocks",
      },
      anchor,
    );
    expect(anchor.querySelector("[aria-selected='true']")?.textContent).toBe("Paragraph");
    view.onKeyDown(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    expect(anchor.querySelector("[aria-selected='true']")?.textContent).toBe("Heading 1");
    expect(view.onKeyDown(new KeyboardEvent("keydown", { key: "Enter" }))).toBe(true);
    expect(chosen).toEqual(["heading1"]);
    view.destroy();
    anchor.remove();
  });
});
