import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Node, type Editor, type JSONContent } from "@tiptap/core";
import { EditorContent, ReactNodeViewRenderer, useEditor, type ReactNodeViewProps } from "@tiptap/react";
import { NodeViewWrapper } from "@tiptap/react";
import { useEffect, type ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import type { BlockErrorHandler } from "./blockError";
import { withBlockBoundary } from "@/components/editor/blockErrorBoundary";

let shouldThrow = true;

function BoomView() {
  if (shouldThrow) throw new Error("render failed");
  return <NodeViewWrapper data-boom-ok="">ok</NodeViewWrapper>;
}

const Boom = Node.create({
  name: "boomBlock",
  group: "block",
  atom: true,
  addAttributes() {
    return { label: { default: null } };
  },
  parseHTML() {
    return [{ tag: "div[data-boom]" }];
  },
  renderHTML() {
    return ["div", { "data-boom": "" }];
  },
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(BoomView as ComponentType<ReactNodeViewProps>));
  },
});

const content: JSONContent = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Alpha" }] },
    { type: "boomBlock", attrs: { label: "keep-me" } },
  ],
};

function Harness({
  onEditor,
  onBlockError,
}: {
  onEditor: (editor: Editor) => void;
  onBlockError?: BlockErrorHandler;
}) {
  const editor = useEditor({
    extensions: [...createEditorExtensions({ onBlockError }), Boom],
    content,
  });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return editor ? <EditorContent editor={editor} /> : null;
}

beforeEach(() => {
  shouldThrow = true;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("block error boundary", () => {
  it("keeps typing and the node when a view throws", async () => {
    const reported: string[] = [];
    let editor!: Editor;
    render(
      <Harness
        onBlockError={(error, node) => reported.push(`${error.message}:${String(node.attrs.label)}`)}
        onEditor={(instance) => (editor = instance)}
      />,
    );
    expect(await screen.findByText("This block failed to render")).toBeTruthy();
    expect(reported).toEqual(["render failed:keep-me"]);
    act(() => {
      editor.commands.insertContentAt(1, "Z");
    });
    expect(editor.getText()).toContain("Z");
    expect(editor.getText()).toContain("Alpha");
    expect(JSON.stringify(editor.getJSON())).toContain('"label":"keep-me"');
    expect(screen.getByRole("button", { name: "Retry" }).getAttribute("type")).toBe("button");
    expect(screen.getByRole("button", { name: "Copy JSON" }).getAttribute("type")).toBe("button");
  });

  it("copies the node JSON and can retry", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    let editor!: Editor;
    render(<Harness onEditor={(instance) => (editor = instance)} />);
    await screen.findByRole("button", { name: "Copy JSON" });
    fireEvent.click(screen.getByRole("button", { name: "Copy JSON" }));
    expect(writeText).toHaveBeenCalledOnce();
    expect(String(writeText.mock.calls[0]?.[0])).toContain("keep-me");
    shouldThrow = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("ok")).toBeTruthy();
    expect(JSON.stringify(editor.getJSON())).toContain('"label":"keep-me"');
  });
});
