import { Editor } from "@tiptap/core";
import { afterEach, expect, it } from "vitest";
import { AskAI } from "./AskAIExtension";
import { createEditorExtensions } from "../schema/extensions";

const editors: Editor[] = [];

afterEach(() => {
  while (editors.length) editors.pop()?.destroy();
});

it("A1 maps an open Ask AI range through a later edit", () => {
  const editor = new Editor({
    extensions: [...createEditorExtensions(), AskAI],
    content: "<p>Hello world</p>",
  });
  editors.push(editor);
  editor.commands.openAskAI({ mode: "selection", from: 7, to: 12 });
  editor.commands.insertContentAt(1, "X");
  expect(editor.storage.askAI.from).toBe(8);
  expect(editor.storage.askAI.to).toBe(13);
});
