const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect } from "react";
import { afterEach, expect, it } from "vitest";
import { AskAIPanel } from "@/components/editor/ai/AskAIPanel";
import { AskAITruncatedError, type AskAITransport } from "@/components/editor/ai/transport";
import { AskAI as AskAIExtension } from "@/editor-core/ai/AskAIExtension";
import { editorExtensions } from "@/components/editor/reactExtensions";

afterEach(() => cleanup());

function Harness({
  transport,
  systemPrompt,
  onEditor,
}: {
  transport: AskAITransport;
  systemPrompt?: string;
  onEditor: (editor: Editor) => void;
}) {
  const editor = useEditor({ extensions: [...editorExtensions, AskAIExtension], content: "<p>Hello world</p>" });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  if (!editor) return null;
  return (
    <>
      <EditorContent editor={editor} />
      <AskAIPanel editor={editor} transport={transport} systemPrompt={systemPrompt} />
    </>
  );
}

async function runImprove(transport: AskAITransport) {
  let editor!: Editor;
  render(<Harness transport={transport} onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  act(() => {
    editor.commands.openAskAI({ mode: "selection", from: 1, to: 6 });
  });
  fireEvent.click(await screen.findByText("Improve writing"));
  return editor;
}

it("A1: a cut-off response is labelled and Accept asks for confirmation", async () => {
  const transport: AskAITransport = async function* () {
    yield "Hi";
    throw new AskAITruncatedError("The response hit the output limit and was cut off.", "max_tokens");
  };
  await runImprove(transport);
  expect(await screen.findByText("Response was cut off — accept anyway?", undefined, { timeout: 4000 })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Accept anyway" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
});

it("a finished response shows a plain Accept", async () => {
  const transport: AskAITransport = async function* () {
    yield "Hi there";
  };
  await runImprove(transport);
  expect(await screen.findByRole("button", { name: "Accept" }, { timeout: 4000 })).toBeTruthy();
  expect(screen.queryByText("Response was cut off — accept anyway?")).toBeNull();
});

it("sends systemPrompt with the request", async () => {
  let seen: { systemPrompt?: string } | undefined;
  const transport: AskAITransport = async function* (request) {
    seen = request;
    yield "Hi there";
  };
  let editor!: Editor;
  render(<Harness transport={transport} systemPrompt="Be brief" onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  act(() => {
    editor.commands.openAskAI({ mode: "selection", from: 1, to: 6 });
  });
  fireEvent.click(await screen.findByText("Improve writing"));
  await screen.findByRole("button", { name: "Accept" });
  expect(seen?.systemPrompt).toBe("Be brief");
});
