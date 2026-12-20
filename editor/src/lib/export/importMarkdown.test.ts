import { Editor } from "@tiptap/core";
import { afterEach, expect, it, vi } from "vitest";
import { table } from "@/components/editor/tableAddon";
import { loadMarkdownManager } from "@/editor-core/markdown/manager";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { importMarkdown } from "./import";

afterEach(() => {
  vi.restoreAllMocks();
});

it("imports Markdown without Tiptap's duplicate extension warning", async () => {
  // The editor's extension list holds both StarterKit and the extensions it expands into;
  // rebuilding a schema from it made Tiptap warn on every import, paste, and Ask AI insert.
  const editor = new Editor({ extensions: [...createEditorExtensions(), ...table().extensions] });
  await loadMarkdownManager();
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  importMarkdown(editor, "# Title\n\n| a | b |\n| - | - |\n| 1 | 2 |\n");
  expect(editor.getJSON().content?.slice(0, 2).map((node) => node.type)).toEqual(["heading", "table"]);
  expect(warn.mock.calls.flat().join(" ")).not.toMatch(/Duplicate extension names/);
  editor.destroy();
});
