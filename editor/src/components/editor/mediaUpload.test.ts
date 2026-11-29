import type { Editor, JSONContent } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { Slice } from "@tiptap/pm/model";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMediaExtensions } from "@/components/editor/mediaExtensions";
import { UPLOAD_HEARTBEAT_MS, getUploadManager, insertMediaFiles } from "@/components/editor/mediaUpload";
import { duplicateBlock } from "@/editor-core/commands/blockCommands";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { createUploadFile, type UploadFileFn, type UploadFileOptions, type UploadFileResult } from "@/lib/mediaUpload";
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

  it("U1: keeps a failed pasted placeholder in an error state and reports it", async () => {
    const { calls, uploadFile } = controlledUpload();
    const onUploadError = vi.fn();
    editor = createEditor(doc(p()), [...editorExtensions, ...createMediaExtensions({ uploadFile, onUploadError })]);
    const manager = getUploadManager(editor)!;

    insertMediaFiles(editor.view, manager, [image, pdf]);
    const id = blocks(editor).find((node) => node.type === "image")!.attrs!.uploadId as string;
    calls[0].reject(new Error("too big"));
    calls[1].resolve({ url: "https://cdn.test/r.pdf" });
    await flush();

    const media = blocks(editor).filter((node) => node.type !== "paragraph");
    expect(media.map((node) => node.type)).toEqual(["image", "fileBlock"]);
    expect(manager.get(id)).toMatchObject({ status: "error", error: "too big" });
    expect(onUploadError).toHaveBeenCalledWith(expect.objectContaining({ message: "too big" }), image);

    // Retry re-uploads into the same block; Remove (cancel) deletes it.
    manager.retry(id);
    expect(calls).toHaveLength(3);
    calls[2].reject(new Error("still too big"));
    await flush();
    manager.cancel(id);
    expect(blocks(editor).some((node) => node.type === "image")).toBe(false);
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

function clipboard(files: File[], plain = "", html = "") {
  return {
    files,
    types: [...(plain ? ["text/plain"] : []), ...(html ? ["text/html"] : []), ...(files.length ? ["Files"] : [])],
    getData: (type: string) => (type === "text/plain" ? plain : type === "text/html" ? html : ""),
  } as unknown as DataTransfer;
}

describe("U1: client-side validation", () => {
  it("rejects files outside accept/maxSize before uploading, with one grouped notice", () => {
    const { calls, uploadFile } = controlledUpload();
    const onUploadError = vi.fn();
    editor = createEditor(doc(p()), [
      ...editorExtensions,
      ...createMediaExtensions({ uploadFile, onUploadError, accept: ["image/*", "application/pdf"], maxSize: 5 }),
    ]);
    const manager = getUploadManager(editor)!;
    const big = new File(["123456"], "big.png", { type: "image/png" });
    const exe = new File(["x"], "app.exe", { type: "application/x-msdownload" });

    expect(insertMediaFiles(editor.view, manager, [image, big, exe, pdf])).toBe(true);
    expect(calls.map((call) => call.file.name)).toEqual(["cat.png", "report.pdf"]);
    expect(blocks(editor).filter((node) => node.type !== "paragraph")).toHaveLength(2);
    const notices = manager.getNotices();
    expect(notices).toHaveLength(1);
    expect(notices[0].message).toMatch(/2 files/);
    expect(notices[0].fileNames).toEqual([
      expect.stringMatching(/^big\.png .*larger than/),
      expect.stringMatching(/^app\.exe .*not allowed/),
    ]);
    expect(onUploadError).toHaveBeenCalledTimes(2);
  });

  const svg = new File(["x"], "a.svg", { type: "image/svg+xml" });
  const big = () => Object.defineProperty(new File(["x"], "a.png", { type: "image/png" }), "size", { value: 11 * 1024 * 1024 });

  it("R14: the built-in server uploader (createUploadFile) gets the example server's defaults (10 MB, its MIME list)", () => {
    const uploadFile = createUploadFile({ endpoint: "/api/upload" });
    editor = createEditor(doc(p()), [...editorExtensions, ...createMediaExtensions({ uploadFile })]);
    const manager = getUploadManager(editor)!;
    expect(manager.validate(svg)).toMatch(/not allowed/);
    expect(manager.validate(new File(["x"], "a.png", { type: "image/png" }))).toBeNull();
    expect(manager.validate(big())).toMatch(/larger than 10 MB/);
  });

  it("R14: a custom uploadFile (and the object-URL fallback) get no defaults; explicit limits still apply", () => {
    for (const options of [{ uploadFile: controlledUpload().uploadFile }, {}]) {
      editor?.destroy();
      editor = createEditor(doc(p()), [...editorExtensions, ...createMediaExtensions(options)]);
      const manager = getUploadManager(editor)!;
      expect(manager.validate(svg)).toBeNull();
      expect(manager.validate(big())).toBeNull();
    }
    editor?.destroy();
    editor = createEditor(doc(p()), [
      ...editorExtensions,
      ...createMediaExtensions({ uploadFile: controlledUpload().uploadFile, accept: ["image/png"], maxSize: 1024 }),
    ]);
    const manager = getUploadManager(editor)!;
    expect(manager.validate(svg)).toMatch(/not allowed/);
    expect(manager.validate(big())).toMatch(/larger than/);
  });

  it("uploadToNode refuses an invalid file and reports it", () => {
    const { calls, uploadFile } = controlledUpload();
    editor = createEditor(doc({ type: "image" }, p()), [
      ...editorExtensions,
      ...createMediaExtensions({ uploadFile, maxSize: 1 }),
    ]);
    const manager = getUploadManager(editor)!;
    expect(manager.uploadToNode(0, image)).toBeNull();
    expect(calls).toHaveLength(0);
    expect(manager.getNotices()).toHaveLength(1);
  });
});

describe("U2/U3: removed placeholders and object URLs", () => {
  it("deleting a placeholder aborts its upload and releases the task", async () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor, manager } = setup(doc(p(text("hello"))), uploadFile);
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    insertMediaFiles(editor.view, manager, [image]);
    const id = blocks(editor).find((node) => node.type === "image")!.attrs!.uploadId as string;

    let pos = -1;
    editor.state.doc.forEach((node, offset) => {
      if (node.type.name === "image") pos = offset;
    });
    editor.commands.deleteRange({ from: pos, to: pos + 1 });
    expect(calls[0].opts.signal.aborted).toBe(true);
    expect(manager.get(id)).toBeUndefined();
  });

  it("undoing the insert aborts the upload; redo brings back an empty block, not a stuck spinner", async () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor, manager } = setup(doc(p(text("hello"))), uploadFile);
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    insertMediaFiles(editor.view, manager, [image]);
    editor.commands.undo();
    expect(calls[0].opts.signal.aborted).toBe(true);
    editor.commands.redo();
    const restored = blocks(editor).find((node) => node.type === "image");
    expect(restored).toBeDefined();
    expect(manager.placeholderStatus(restored!.attrs!).kind).toBe("stale");
  });

  it("revokes an object URL once no block uses it, and re-creates it if undo brings the block back", async () => {
    const created: string[] = [];
    const revoked: string[] = [];
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: vi.fn(() => {
          created.push(`blob:http://localhost/${created.length}`);
          return created[created.length - 1];
        }),
        revokeObjectURL: vi.fn((url: string) => revoked.push(url)),
      }),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { editor, manager } = setup(doc(p(text("hello"))));
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    insertMediaFiles(editor.view, manager, [image]);
    await flush();
    const src = blocks(editor).find((node) => node.type === "image")!.attrs!.src as string;
    expect(src).toBe("blob:http://localhost/0");

    let pos = -1;
    editor.state.doc.forEach((node, offset) => {
      if (node.type.name === "image") pos = offset;
    });
    // A separate undo step from the insert (history groups adjacent edits made in quick succession).
    editor.view.dispatch(closeHistory(editor.state.tr));
    editor.commands.deleteRange({ from: pos, to: pos + 1 });
    expect(revoked).toEqual([src]);

    editor.commands.undo();
    const back = blocks(editor).find((node) => node.type === "image")!.attrs!.src as string;
    expect(back).toBe("blob:http://localhost/1");
    expect(revoked).toEqual([src]);

    // Replacing the src releases the URL too.
    editor.state.doc.forEach((node, offset) => {
      if (node.type.name === "image") pos = offset;
    });
    editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, "src", "https://cdn.test/x.png"));
    expect(revoked).toEqual([src, back]);
    vi.unstubAllGlobals();
  });
});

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

  it("U4: an Office paste (HTML + text + an image of it) keeps the text", () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor } = setup(doc(p(text("hello"))), uploadFile);
    expect(paste(editor, clipboard([image], "hello world", "<p>hello world</p>"))).toBe(false);
    expect(paste(editor, clipboard([]))).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("U4: a Finder paste (files plus their names as text) uploads the files", () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor } = setup(doc(p(text("hello"))), uploadFile);
    expect(paste(editor, clipboard([image, pdf], "cat.png\nreport.pdf"))).toBe(true);
    expect(calls.map((call) => call.file.name)).toEqual(["cat.png", "report.pdf"]);
    expect(paste(editor, clipboard([image], "/Users/me/Desktop/cat.png"))).toBe(true);
  });

  it("U4: a screenshot paste (just an image) uploads it", () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor } = setup(doc(p(text("hello"))), uploadFile);
    expect(paste(editor, clipboard([new File(["png"], "image.png", { type: "image/png" })]))).toBe(true);
    expect(calls).toHaveLength(1);
  });

  it("U4: plain text that is more than the file names wins", () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor } = setup(doc(p(text("hello"))), uploadFile);
    expect(paste(editor, clipboard([image], "Some sentence from a doc"))).toBe(false);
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

describe("R4: copies of a placeholder never share its upload", () => {
  const placeholders = (current: Editor) => {
    const found: { pos: number; attrs: Record<string, unknown> }[] = [];
    current.state.doc.descendants((node, pos) => {
      if (node.type.name === "image") found.push({ pos, attrs: node.attrs });
      return true;
    });
    return found;
  };
  const cleared = { uploadId: null, uploaderClientId: null, uploadStartedAt: null };

  function uploading() {
    const { calls, uploadFile } = controlledUpload();
    const { editor, manager } = setup(doc(p(text("hello"))), uploadFile);
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    insertMediaFiles(editor.view, manager, [image]);
    const [original] = placeholders(editor);
    return { editor, manager, calls, id: original.attrs.uploadId as string, pos: original.pos };
  }

  function deleteOriginal(current: Editor, id: string) {
    const original = placeholders(current).find((block) => block.attrs.uploadId === id)!;
    current.commands.deleteRange({ from: original.pos, to: original.pos + 1 });
  }

  it("Mod-D on a placeholder: the copy is a plain empty block; deleting the original still aborts", () => {
    const { editor, manager, calls, id, pos } = uploading();
    editor.commands.setNodeSelection(pos);
    expect(editor.commands.duplicateCurrentBlock()).toBe(true);
    const [first, second] = placeholders(editor);
    expect(first.attrs.uploadId).toBe(id);
    expect(second.attrs).toMatchObject(cleared);

    deleteOriginal(editor, id);
    expect(calls[0].opts.signal.aborted).toBe(true);
    expect(manager.get(id)).toBeUndefined();
  });

  it("duplicateBlock (block menu) strips the copy too", () => {
    const { editor, calls, id, pos } = uploading();
    const node = editor.state.doc.nodeAt(pos)!;
    duplicateBlock(editor, { node, pos, end: pos + node.nodeSize });
    const [first, second] = placeholders(editor);
    expect(first.attrs.uploadId).toBe(id);
    expect(second.attrs).toMatchObject(cleared);
    deleteOriginal(editor, id);
    expect(calls[0].opts.signal.aborted).toBe(true);
  });

  it("a pasted placeholder is stripped, whether or not the original is still there", () => {
    const { editor, calls, id, pos } = uploading();
    const node = editor.state.doc.nodeAt(pos)!;
    const pasteNode = () =>
      editor.view.dispatch(
        editor.state.tr.insert(editor.state.doc.content.size, node).setMeta("uiEvent", "paste"),
      );
    pasteNode();
    expect(placeholders(editor).map((block) => block.attrs.uploadId)).toEqual([id, null]);
    expect(placeholders(editor)[1].attrs).toMatchObject(cleared);

    deleteOriginal(editor, id);
    expect(calls[0].opts.signal.aborted).toBe(true);
    // Cut, then paste: the original is gone, and the paste still doesn't bring the upload back.
    pasteNode();
    expect(placeholders(editor).every((block) => block.attrs.uploadId === null)).toBe(true);
  });

  it("moving a placeholder (drag) keeps its upload", async () => {
    const { editor, manager, calls, id, pos } = uploading();
    const node = editor.state.doc.nodeAt(pos)!;
    const tr = editor.state.tr.delete(pos, pos + node.nodeSize).insert(0, node).setMeta("uiEvent", "drop");
    editor.view.dispatch(tr);
    expect(placeholders(editor).map((block) => block.attrs.uploadId)).toEqual([id]);
    expect(calls[0].opts.signal.aborted).toBe(false);
    expect(manager.get(id)?.status).toBe("uploading");
    calls[0].resolve({ url: "https://cdn.test/cat.png" });
    await flush();
    expect(placeholders(editor)[0].attrs.src).toBe("https://cdn.test/cat.png");
  });

  it("refreshes uploadStartedAt on progress (throttled) and on retry", async () => {
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const { editor, manager, calls, id } = uploading();
    const startedAt = () => placeholders(editor)[0].attrs.uploadStartedAt;
    expect(startedAt()).toBe(1_000_000);

    now += 5_000;
    calls[0].opts.onProgress(10);
    expect(startedAt()).toBe(1_000_000);
    now += UPLOAD_HEARTBEAT_MS;
    calls[0].opts.onProgress(50);
    expect(startedAt()).toBe(now);
    const before = now;
    now += 1_000;
    calls[0].opts.onProgress(60);
    expect(startedAt()).toBe(before);

    calls[0].reject(new Error("offline"));
    await flush();
    now += 2_000;
    manager.retry(id);
    expect(startedAt()).toBe(now);
  });
});

describe("R13: blocks sharing one released object URL", () => {
  it("undo brings back every block that used the URL, all with the same fresh one", async () => {
    const created: string[] = [];
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: vi.fn(() => {
          created.push(`blob:http://localhost/${created.length}`);
          return created[created.length - 1];
        }),
        revokeObjectURL: vi.fn(),
      }),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { editor, manager } = setup(doc(p(text("hello"))));
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    insertMediaFiles(editor.view, manager, [image]);
    await flush();
    const images = () => {
      const found: { pos: number; src: unknown }[] = [];
      editor.state.doc.forEach((node, offset) => {
        if (node.type.name === "image") found.push({ pos: offset, src: node.attrs.src });
      });
      return found;
    };
    // Duplicate the finished image: both blocks use blob:…/0.
    editor.commands.setNodeSelection(images()[0].pos);
    editor.commands.duplicateCurrentBlock();
    expect(images().map((found) => found.src)).toEqual(["blob:http://localhost/0", "blob:http://localhost/0"]);

    // Delete both in one step, then undo.
    editor.view.dispatch(closeHistory(editor.state.tr));
    const [first, second] = images();
    editor.commands.deleteRange({ from: first.pos, to: second.pos + 1 });
    expect(images()).toHaveLength(0);
    editor.commands.undo();
    const back = images().map((found) => found.src);
    expect(back).toHaveLength(2);
    expect(back[0]).toBe("blob:http://localhost/1");
    expect(back[1]).toBe(back[0]);
    expect(manager.objectUrls!.isLive(back[0] as string)).toBe(true);
    vi.unstubAllGlobals();
  });

  it("U1 a finished upload lands while the editor is locked, and a blocked insert does not start", async () => {
    const { calls, uploadFile } = controlledUpload();
    const { editor, manager } = setup(doc(p()), uploadFile);
    editor.commands.lockEditor("ask-ai");
    expect(insertMediaFiles(editor.view, manager, [image])).toBe(true);
    expect(calls).toHaveLength(0);
    expect(blocks(editor).some((node) => node.attrs?.uploadId)).toBe(false);

    editor.commands.unlockEditor("ask-ai");
    insertMediaFiles(editor.view, manager, [image]);
    expect(calls).toHaveLength(1);
    editor.commands.lockEditor("ask-ai");
    calls[0]!.resolve({ url: "https://cdn.test/cat.png" });
    await flush();
    const done = blocks(editor).find((node) => node.type === "image");
    expect(done?.attrs).toMatchObject({ src: "https://cdn.test/cat.png", uploadId: null });
  });
});
