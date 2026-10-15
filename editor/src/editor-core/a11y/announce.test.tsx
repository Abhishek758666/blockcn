const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import type { Editor as EditorInstance, Extensions, JSONContent } from "@tiptap/core";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@/components/editor/Editor";
import { createMentionExtensions } from "@/components/editor/addons/mentions";
import { useEditor } from "@/components/editor/useEditor";
import { ANNOUNCE_META } from "@/editor-core/a11y/announce";
import { deleteBlock, getTopLevelBlockAt, turnBlockInto } from "@/editor-core/commands/blockCommands";
import { editorExtensions } from "@/editor-core/schema/extensions";
import { blockSelection, deleteSelectedBlocks } from "@/editor-core/selection/multiBlock";

afterEach(() => cleanup());

function Harness({
  content,
  extensions = editorExtensions,
  onEditor,
}: {
  content: JSONContent | string;
  extensions?: Extensions;
  onEditor: (editor: EditorInstance) => void;
}) {
  const editor = useEditor({ extensions, content });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  if (!editor) return null;
  return (
    <Editor.Root editor={editor}>
      <Editor.Content />
    </Editor.Root>
  );
}

async function mount(content: JSONContent | string, extensions: Extensions = editorExtensions) {
  let editor!: EditorInstance;
  render(<Harness content={content} extensions={extensions} onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  return editor;
}

const live = () => document.querySelector("[data-block-announcer]");

describe("block announcements", () => {
  it("reads a move, a turn into, and a delete", async () => {
    const editor = await mount("<p>Alpha</p><p>Beta</p>");
    act(() => {
      editor.commands.moveBlockDown();
    });
    await waitFor(() => expect(live()?.textContent).toBe("Block moved down"));

    const block = getTopLevelBlockAt(editor.view, 1);
    expect(block).not.toBeNull();
    act(() => {
      turnBlockInto(editor, block!, "heading1");
    });
    await waitFor(() => expect(live()?.textContent).toBe("Turned into Heading 1"));

    const heading = getTopLevelBlockAt(editor.view, 1);
    act(() => {
      deleteBlock(editor, heading!);
    });
    await waitFor(() => expect(live()?.textContent).toBe("Block deleted"));
    expect(editor.getText()).toContain("Alpha");
  });

  it("names a multi-block delete by the count", async () => {
    const editor = await mount("<p>a</p><p>b</p><p>c</p>");
    let spoken = "";
    editor.on("transaction", ({ transaction }) => {
      const message = transaction.getMeta(ANNOUNCE_META);
      if (typeof message === "string") spoken = message;
    });
    act(() => {
      const { doc } = editor.state;
      editor.view.dispatch(editor.state.tr.setSelection(blockSelection(doc, 0, doc.content.size)));
      deleteSelectedBlocks(editor);
    });
    await waitFor(() => expect(spoken).toBe("3 blocks deleted"));
  });

  it("labels a to-do checkbox with its text and state", async () => {
    const editor = await mount({
      type: "doc",
      content: [
        {
          type: "taskList",
          content: [
            {
              type: "taskItem",
              attrs: { checked: false },
              content: [{ type: "paragraph", content: [{ type: "text", text: "Buy milk" }] }],
            },
          ],
        },
      ],
    });
    const box = () => document.querySelector<HTMLInputElement>('[data-type="taskList"] input[type="checkbox"]');
    await waitFor(() => expect(box()?.getAttribute("aria-label")).toBe("Not done, Buy milk"));
    fireEvent.click(box()!);
    await waitFor(() => expect(box()?.getAttribute("aria-label")).toBe("Done, Buy milk"));
    editor.destroy();
  });

  it("names the mention list", async () => {
    const extensions = [
      ...editorExtensions,
      ...createMentionExtensions({
        fetchMentions: async () => [{ id: "ada", label: "Ada" }],
      }),
    ];
    const editor = await mount("<p></p>", extensions);
    act(() => {
      editor.commands.focus();
      editor.commands.insertContent("@");
    });
    await waitFor(() => expect(document.querySelector("[role=listbox]")?.getAttribute("aria-label")).toBe("Mentions"));
    editor.destroy();
  });
});
