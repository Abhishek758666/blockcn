import { useEffect } from "react";

// jsdom's Range has no layout APIs. ProseMirror calls them while scrolling
// the selection into view.
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { afterEach, expect, it } from "vitest";
import { createMediaExtensions } from "@/components/editor/mediaExtensions";
import { getUploadManager, insertMediaFiles } from "@/components/editor/mediaUpload";
import { editorExtensions } from "@/components/editor/reactExtensions";
import type { UploadFileFn } from "@/lib/mediaUpload";

afterEach(() => {
  cleanup();
});

const settle: { resolve?: (url: string) => void; reject?: (error: Error) => void } = {};
let attempts = 0;
const uploadFile: UploadFileFn = (_file, { onProgress }) =>
  new Promise((resolve, reject) => {
    attempts += 1;
    onProgress(30);
    settle.resolve = (url) => resolve({ url });
    settle.reject = reject;
  });
const extensions = [...editorExtensions, ...createMediaExtensions({ uploadFile })];

function Harness({ content, onEditor }: { content: string; onEditor: (editor: Editor) => void }) {
  const editor = useEditor({ extensions, content });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return editor ? <EditorContent editor={editor} /> : null;
}

async function mount(content: string) {
  let editor: Editor | undefined;
  render(<Harness content={content} onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  return editor!;
}

it("shows progress for a pasted file, then the uploaded image", async () => {
  const editor = await mount("<p></p>");
  const file = new File(["png"], "cat.png", { type: "image/png" });

  act(() => {
    insertMediaFiles(editor.view, getUploadManager(editor)!, [file]);
  });

  const bar = await screen.findByRole("progressbar", { name: "Uploading cat.png" });
  expect(bar.getAttribute("aria-valuenow")).toBe("30");
  expect((await screen.findByRole("status")).textContent).toContain("Uploading cat.png, 25 percent");

  await act(async () => settle.resolve!("https://cdn.test/cat.png"));
  await waitFor(() =>
    expect(document.querySelector("img")?.getAttribute("src")).toBe("https://cdn.test/cat.png"),
  );
  expect(screen.queryByRole("progressbar")).toBeNull();
  editor.destroy();
});

it("Upload-tab failures show the error with Retry and Dismiss", async () => {
  const editor = await mount('<div data-type="fileBlock"></div>');
  const before = attempts;

  act(() => {
    getUploadManager(editor)!.uploadToNode(0, new File(["x"], "notes.txt", { type: "text/plain" }));
  });
  await act(async () => settle.reject!(new Error("File type not allowed.")));

  expect(await screen.findByText("Couldn’t upload notes.txt")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toBe("File type not allowed.");

  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(attempts).toBe(before + 2);
  expect(await screen.findByRole("progressbar")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Cancel upload" }));
  expect(await screen.findByText("Add a file")).toBeTruthy();
  expect(editor.getJSON().content?.[0].attrs?.uploadId).toBeNull();
  editor.destroy();
});

it("U1: a failed pasted upload stays visible with the error, Retry and Remove", async () => {
  const editor = await mount("<p></p>");
  act(() => {
    insertMediaFiles(editor.view, getUploadManager(editor)!, [new File(["png"], "dog.png", { type: "image/png" })]);
  });
  await screen.findByRole("progressbar");
  const before = attempts;
  await act(async () => settle.reject!(new Error("Server is full")));

  expect((await screen.findByRole("alert")).textContent).toBe("Server is full");
  expect(screen.getByText("Couldn’t upload dog.png")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(attempts).toBe(before + 1);
  await act(async () => settle.reject!(new Error("Still full")));
  await screen.findByText("Still full");

  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await waitFor(() => expect(editor.getJSON().content?.some((node) => node.type === "image")).toBe(false));
  editor.destroy();
});
