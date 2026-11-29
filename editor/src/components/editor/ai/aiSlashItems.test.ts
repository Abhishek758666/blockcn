import { Editor } from "@tiptap/core";
import { afterEach, expect, it } from "vitest";
import { AskAI } from "../../../editor-core/ai/AskAIExtension";
import { createEditorExtensions } from "../../../editor-core/schema/extensions";
import { aiSlashItems } from "./aiSlashItems";

const editors: Editor[] = [];

afterEach(() => {
  while (editors.length) editors.pop()?.destroy();
});

it("opens Ask AI at the slash after the caret has moved to the end", () => {
  const editor = new Editor({
    extensions: [...createEditorExtensions(), AskAI],
    content: "<p>Hello world</p><p>Tail</p>",
  });
  editors.push(editor);
  const item = aiSlashItems().items.find((entry) => entry.id === "ask-ai-continue");
  expect(item).toBeDefined();
  editor.commands.setTextSelection(editor.state.doc.content.size);
  item!.command(editor, { from: 1, to: 2 });
  expect(editor.storage.askAI.from).toBe(1);
  expect(editor.storage.askAI.to).toBe(1);
  expect(editor.state.selection.from).toBe(1);
  expect(editor.state.doc.textContent.startsWith("ello")).toBe(true);
});
