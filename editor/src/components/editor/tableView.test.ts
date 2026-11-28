import { Editor } from "@tiptap/core";
import { afterEach, expect, it } from "vitest";
import { doc, fullSchemaExtensions, p, text } from "@/test/editor";

let editor: Editor | undefined;

afterEach(() => {
  editor?.destroy();
  editor = undefined;
});

const table = {
  type: "table",
  content: [1, 2].map(() => ({
    type: "tableRow",
    content: [1, 2].map(() => ({ type: "tableCell", content: [p(text("x"))] })),
  })),
};

function rows(): number {
  let count = 0;
  editor!.state.doc.descendants((node) => {
    if (node.type.name === "tableRow") count += 1;
  });
  return count;
}

const addRow = () => editor!.view.dom.querySelector<HTMLButtonElement>(".table-add-row");

it("shows no add bars in an editor created read-only", () => {
  editor = new Editor({ extensions: fullSchemaExtensions, content: doc(table), editable: false });
  expect(addRow()).toBeNull();
});

it("removes the add bars when the editor turns read-only, and brings them back", () => {
  editor = new Editor({ extensions: fullSchemaExtensions, content: doc(table) });
  const bar = addRow();
  expect(bar).not.toBeNull();

  editor.setEditable(false);
  expect(addRow()).toBeNull();
  // A detached bar from before the switch does not edit either.
  bar!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(rows()).toBe(2);

  editor.setEditable(true);
  expect(addRow()).not.toBeNull();
  addRow()!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(rows()).toBe(3);
});

it("hides the add bars while the editor is locked", () => {
  editor = new Editor({ extensions: fullSchemaExtensions, content: doc(table) });
  editor.commands.lockEditor("test");
  expect(addRow()).toBeNull();
  editor.commands.unlockEditor("test");
  expect(addRow()).not.toBeNull();
});
