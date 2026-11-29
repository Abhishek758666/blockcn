const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor, JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect } from "react";
import { afterEach, expect, it } from "vitest";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { createMediaExtensions } from "@/components/editor/mediaExtensions";

afterEach(() => cleanup());

const extensions = [...editorExtensions, ...createMediaExtensions()];
const PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
  (char) => char.charCodeAt(0),
);

function gallery(...images: Array<{ src: string; alt: string }>): JSONContent {
  return { type: "doc", content: [{ type: "gallery", attrs: { images } }, { type: "paragraph" }] };
}

function Harness({ content, onEditor }: { content: JSONContent; onEditor: (editor: Editor) => void }) {
  const editor = useEditor({ extensions, content });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return editor ? <EditorContent editor={editor} /> : null;
}

async function mount(content: JSONContent) {
  let editor!: Editor;
  render(<Harness content={content} onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  await screen.findByRole("button", { name: "one" });
  return editor;
}

function images(editor: Editor): Array<{ src: string; alt: string }> {
  return editor.state.doc.firstChild!.attrs.images as Array<{ src: string; alt: string }>;
}

const one = { src: "https://x.test/1.png", alt: "one" };
const two = { src: "https://x.test/2.png", alt: "two" };

it("adding files keeps an image added while the files were being read", async () => {
  const editor = await mount(gallery(one, two));
  fireEvent.click(screen.getByRole("button", { name: "Add images" }));
  const input = await waitFor(() => {
    const found = document.querySelector<HTMLInputElement>('input[type="file"]');
    expect(found).not.toBeNull();
    return found!;
  });
  Object.defineProperty(input, "files", { value: [new File([PNG], "pic.png", { type: "image/png" })] });
  fireEvent.change(input);
  // A collaborator's image lands before the file read finishes.
  const third = { src: "https://x.test/3.png", alt: "three" };
  act(() => {
    editor.view.dispatch(editor.state.tr.setNodeAttribute(0, "images", [one, two, third]));
  });
  await waitFor(() => expect(images(editor)).toHaveLength(4));
  expect(images(editor).slice(0, 3)).toEqual([one, two, third]);
  expect(images(editor)[3]).toMatchObject({ alt: "pic" });
});

it("alt text typed in the lightbox is kept when the arrows move on or Escape closes it", async () => {
  const editor = await mount(gallery(one, two));
  fireEvent.click(screen.getByRole("button", { name: "one" }));
  const field = await screen.findByPlaceholderText("Describe the image");
  fireEvent.change(field, { target: { value: "first" } });
  fireEvent.click(screen.getByRole("button", { name: "Next image" }));
  await waitFor(() => expect(images(editor)[0]!.alt).toBe("first"));

  const next = await screen.findByDisplayValue("two");
  fireEvent.change(next, { target: { value: "second" } });
  fireEvent.keyDown(next, { key: "Escape" });
  await waitFor(() => expect(screen.queryByPlaceholderText("Describe the image")).toBeNull());
  expect(images(editor)[1]!.alt).toBe("second");
});

it("an alt edit open when the gallery is deleted is dropped without an error", async () => {
  const editor = await mount(gallery(one, two));
  fireEvent.click(screen.getByRole("button", { name: "one" }));
  const field = await screen.findByPlaceholderText("Describe the image");
  fireEvent.change(field, { target: { value: "late" } });
  const errors: unknown[] = [];
  const onError = (event: ErrorEvent) => errors.push(event.error);
  window.addEventListener("error", onError);
  // A collaborator removes the gallery while the lightbox is open.
  act(() => {
    editor.view.dispatch(editor.state.tr.delete(0, editor.state.doc.firstChild!.nodeSize));
  });
  await waitFor(() => expect(screen.queryByPlaceholderText("Describe the image")).toBeNull());
  window.removeEventListener("error", onError);
  expect(errors).toEqual([]);
  expect(editor.state.doc.firstChild!.type.name).not.toBe("gallery");
});
