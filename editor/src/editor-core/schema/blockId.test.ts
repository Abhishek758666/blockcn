import type { Editor } from "@tiptap/core";
import type { JSONContent } from "@tiptap/core";
import { afterEach, expect, it, vi } from "vitest";
import { getTopLevelBlockAt } from "../commands/blockCommands";
import { duplicateBlock } from "../commands/blockCommands";
import { createEditor, doc, p, text } from "../../test/editor";
import { copyBlockLink, highlightBlockFromHash } from "./blockId";

let editor: Editor;

afterEach(() => {
  editor?.destroy();
  window.location.hash = "";
  vi.unstubAllGlobals();
});

function firstBlockId(current: Editor): string | undefined {
  const json = current.getJSON() as JSONContent;
  const id = json.content?.[0]?.attrs?.blockId;
  return typeof id === "string" ? id : undefined;
}

it("copies a stable hash link for a block", async () => {
  editor = createEditor(doc(p(text("Hello"))));
  const written: string[] = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (value: string) => {
        written.push(value);
        return Promise.resolve();
      },
    },
  });
  const block = getTopLevelBlockAt(editor.view, 1);
  expect(block).not.toBeNull();
  await copyBlockLink(editor, block!);
  const id = firstBlockId(editor);
  expect(id).toEqual(expect.any(String));
  expect(written[0]).toContain(`#block-${id}`);
  await copyBlockLink(editor, getTopLevelBlockAt(editor.view, 1)!);
  expect(firstBlockId(editor)).toBe(id);
  expect(editor.getJSON()).not.toMatchObject({ content: [{ attrs: { blockId: null } }] });
});

it("gives a duplicate its own id", async () => {
  editor = createEditor(doc(p(text("Hello"))));
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: () => Promise.resolve() },
  });
  const block = getTopLevelBlockAt(editor.view, 1)!;
  await copyBlockLink(editor, block);
  const id = firstBlockId(editor);
  duplicateBlock(editor, getTopLevelBlockAt(editor.view, 1)!);
  const json = editor.getJSON() as JSONContent;
  expect(json.content?.[0]?.attrs?.blockId).toBe(id);
  expect(json.content?.[1]?.attrs?.blockId).toBeUndefined();
});

it("highlights the block named in the location hash", () => {
  editor = createEditor({
    type: "doc",
    content: [{ type: "paragraph", attrs: { blockId: "abc" }, content: [text("Hello")] }],
  });
  window.location.hash = "#block-abc";
  highlightBlockFromHash(editor);
  const target = editor.view.dom.querySelector("#block-abc");
  expect(target).not.toBeNull();
  expect(target?.classList.contains("block-link-target")).toBe(true);
});
