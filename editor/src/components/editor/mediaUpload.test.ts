import type { Editor, JSONContent } from "@tiptap/core";
import { Slice } from "@tiptap/pm/model";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMediaExtensions } from "@/components/editor/mediaExtensions";
import { getUploadManager, insertMediaFiles } from "@/components/editor/mediaUpload";
import { editorExtensions } from "@/editor-core/schema/extensions";
import type { UploadFileFn, UploadFileOptions, UploadFileResult } from "@/lib/mediaUpload";
import { createEditor, doc, p, text } from "@/test/editor";

interface Call {
  file: File;
  opts: UploadFileOptions;
  resolve(result: UploadFileResult): void;
  reject(error: unknown): void;
}

/** An uploadFile whose calls the test settles by hand. */
function controlledUpload() {
  const calls: Call[] = [];
  const uploadFile: UploadFileFn = (file, opts) =>
    new Promise((resolve, reject) => calls.push({ file, opts, resolve, reject }));
  return { calls, uploadFile };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const image = new File(["png"], "cat.png", { type: "image/png" });
const video = new File(["mp4"], "clip.mp4", { type: "video/mp4" });
const pdf = new File(["pdf"], "report.pdf", { type: "application/pdf" });

let editor: Editor | null = null;

function setup(content: JSONContent = doc(p(text("hello"))), uploadFile?: UploadFileFn) {
  editor = createEditor(content, [...editorExtensions, ...createMediaExtensions({ uploadFile })]);
  return { editor, manager: getUploadManager(editor)! };
}

const blocks = (current: Editor) => current.getJSON().content ?? [];

afterEach(() => {
  editor?.destroy();
  editor = null;
  vi.restoreAllMocks();
});

describe("media uploads", () => {
  it("inserts one placeholder per file, typed by MIME, and swaps in the URLs", async () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor, manager } = setup(doc(p()), uploadFile);

    expect(insertMediaFiles(editor.view, manager, [image, video, pdf])).toBe(true);

    const placeholders = blocks(editor).filter((node) => node.attrs?.uploadId);
    expect(placeholders.map((node) => node.type)).toEqual(["image", "videoBlock", "fileBlock"]);
    expect(placeholders[2].attrs).toMatchObject({ name: "report.pdf", src: null });
    expect(calls.map((call) => call.file)).toEqual([image, video, pdf]);

    const ids = placeholders.map((node) => node.attrs!.uploadId as string);
    calls[0].opts.onProgress(42);
    expect(manager.get(ids[0])).toMatchObject({ status: "uploading", progress: 42 });

    calls[0].resolve({ url: "https://cdn.test/cat.png" });
    calls[1].resolve({ url: "https://cdn.test/clip.mp4" });
    calls[2].resolve({ url: "https://cdn.test/r.pdf", name: "Report.pdf", mimeType: "application/pdf" });
    await flush();

    const done = blocks(editor).filter((node) => node.type !== "paragraph");
    expect(done.map((node) => node.attrs?.src)).toEqual([
      "https://cdn.test/cat.png",
      "https://cdn.test/clip.mp4",
      "https://cdn.test/r.pdf",
    ]);
    expect(done.every((node) => node.attrs?.uploadId === null)).toBe(true);
    expect(done[2].attrs).toMatchObject({ name: "Report.pdf", size: 3, mimeType: "application/pdf" });
    expect(ids.map((id) => manager.get(id))).toEqual([undefined, undefined, undefined]);
  });

  it("removes a pasted placeholder when its upload fails, leaving the others", async () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor, manager } = setup(doc(p()), uploadFile);
    vi.spyOn(console, "error").mockImplementation(() => {});

    insertMediaFiles(editor.view, manager, [image, pdf]);
    calls[0].reject(new Error("too big"));
    calls[1].resolve({ url: "https://cdn.test/r.pdf" });
    await flush();

    const media = blocks(editor).filter((node) => node.type !== "paragraph");
    expect(media.map((node) => node.type)).toEqual(["fileBlock"]);
    expect(media[0].attrs?.src).toBe("https://cdn.test/r.pdf");
  });

  it("cancelling a placeholder aborts the upload and removes the block", async () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor, manager } = setup(doc(p()), uploadFile);

    insertMediaFiles(editor.view, manager, [image]);
    const id = blocks(editor).find((node) => node.type === "image")!.attrs!.uploadId as string;
    manager.cancel(id);

    expect(calls[0].opts.signal.aborted).toBe(true);
    expect(blocks(editor).some((node) => node.type === "image")).toBe(false);
    // A late result for a cancelled upload is ignored.
    calls[0].resolve({ url: "https://cdn.test/cat.png" });
    await flush();
    expect(blocks(editor).some((node) => node.type === "image")).toBe(false);
  });

  it("an Upload-tab upload shows an error, then retries into the same block", async () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor, manager } = setup(doc({ type: "image" }, p()), uploadFile);

    const id = manager.uploadToNode(0, image)!;
    expect(blocks(editor)[0].attrs?.uploadId).toBe(id);

    calls[0].reject(new Error("Server said no"));
    await flush();
    expect(manager.get(id)).toMatchObject({ status: "error", error: "Server said no" });
    expect(blocks(editor)[0].type).toBe("image");

    manager.retry(id);
    expect(calls).toHaveLength(2);
    expect(manager.get(id)?.status).toBe("uploading");
    calls[1].resolve({ url: "https://cdn.test/cat.png" });
    await flush();
    expect(blocks(editor)[0].attrs).toMatchObject({ src: "https://cdn.test/cat.png", uploadId: null });
  });

  it("cancelling an Upload-tab upload returns the block to its empty state", () => {
    const { uploadFile } = controlledUpload();
    const { editor, manager } = setup(doc({ type: "audioBlock" }, p()), uploadFile);

    const id = manager.uploadToNode(0, new File(["a"], "a.mp3", { type: "audio/mpeg" }))!;
    manager.cancel(id);

    expect(blocks(editor)[0]).toMatchObject({ type: "audioBlock", attrs: { src: null, uploadId: null } });
    expect(manager.get(id)).toBeUndefined();
  });

  it("keeps the upload swap out of history, so one undo removes the block", async () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor, manager } = setup(doc(p(text("hello"))), uploadFile);
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);

    insertMediaFiles(editor.view, manager, [image]);
    calls[0].resolve({ url: "https://cdn.test/cat.png" });
    await flush();
    expect(blocks(editor).some((node) => node.attrs?.src === "https://cdn.test/cat.png")).toBe(true);

    editor.commands.undo();
    expect(blocks(editor).some((node) => node.type === "image")).toBe(false);
  });

  it("drops a finished upload whose block was deleted meanwhile", async () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor, manager } = setup(doc(p()), uploadFile);

    insertMediaFiles(editor.view, manager, [image]);
    editor.commands.setContent(doc(p(text("replaced"))));
    calls[0].resolve({ url: "https://cdn.test/cat.png" });
    await flush();

    expect(blocks(editor).map((node) => node.type)).toEqual(["paragraph"]);
    expect(nodeText(blocks(editor)[0])).toBe("replaced");
  });

  it("falls back to object URLs with a one-time dev warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const createObjectURL = vi.fn(() => "blob:http://localhost/abc");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
    const { editor, manager } = setup(doc(p()));

    insertMediaFiles(editor.view, manager, [video, video]);
    await flush();

    const media = blocks(editor).filter((node) => node.type === "videoBlock");
    expect(media.map((node) => node.attrs?.src)).toEqual([
      "blob:http://localhost/abc",
      "blob:http://localhost/abc",
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/object URLs/);

    editor.destroy();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:http://localhost/abc");
    vi.unstubAllGlobals();
  });
});

function clipboard(files: File[], plain = "") {
  return {
    files,
    getData: (type: string) => (type === "text/plain" ? plain : ""),
  } as unknown as DataTransfer;
}

describe("media paste and drop", () => {
  const paste = (current: Editor, data: DataTransfer) =>
    current.view.someProp("handlePaste", (handler) =>
      handler(current.view, { clipboardData: data } as ClipboardEvent, Slice.empty),
    ) ?? false;

  const drop = (current: Editor, data: DataTransfer, coords: { pos: number; inside: number }) => {
    current.view.posAtCoords = () => coords;
    const event = { dataTransfer: data, clientX: 0, clientY: 0, preventDefault: vi.fn() };
    return (
      current.view.someProp("handleDrop", (handler) =>
        handler(current.view, event as unknown as DragEvent, Slice.empty, false),
      ) ?? false
    );
  };

  it("pastes files as placeholders at the caret", () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor } = setup(doc(p(text("hello"))), uploadFile);
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);

    expect(paste(editor, clipboard([image, pdf]))).toBe(true);
    // Splitting at the end of "hello" leaves an empty paragraph to keep typing in.
    expect(blocks(editor).map((node) => node.type)).toEqual([
      "paragraph",
      "image",
      "fileBlock",
      "paragraph",
    ]);
    expect(calls).toHaveLength(2);
  });

  it("leaves pastes with text alone (e.g. Office copies a picture of the text)", () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor } = setup(doc(p(text("hello"))), uploadFile);

    expect(paste(editor, clipboard([image], "hello world"))).toBe(false);
    expect(paste(editor, clipboard([]))).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("drops files at a valid block position near the drop point", () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor } = setup(doc(p(text("one")), p(text("two"))), uploadFile);

    // Inside "two": the blocks land on a block boundary instead of splitting the text.
    expect(drop(editor, clipboard([image, video]), { pos: 7, inside: -1 })).toBe(true);
    expect(blocks(editor).map((node) => node.type)).toEqual([
      "paragraph",
      "image",
      "videoBlock",
      "paragraph",
    ]);
    expect(blocks(editor).map(nodeText)).toEqual(["one", "", "", "two"]);
    expect(calls).toHaveLength(2);
  });

  it("dropping one file on an empty block of its type fills that block", () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor } = setup(doc({ type: "image" }, p()), uploadFile);

    expect(drop(editor, clipboard([image]), { pos: 0, inside: 0 })).toBe(true);
    expect(blocks(editor).map((node) => node.type)).toEqual(["image", "paragraph"]);
    expect(blocks(editor)[0].attrs?.uploadId).toBeTruthy();
    expect(calls).toHaveLength(1);
  });

  it("does nothing for a doc without media nodes", () => {
    editor = createEditor(doc(p(text("hello"))), editorExtensions);
    expect(paste(editor, clipboard([image]))).toBe(false);
  });
});

function nodeText(node: JSONContent): string {
  return node.text ?? (node.content ?? []).map(nodeText).join("");
}
