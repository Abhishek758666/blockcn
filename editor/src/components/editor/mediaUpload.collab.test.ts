import { Editor, type JSONContent } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { Slice } from "@tiptap/pm/model";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createMediaExtensions } from "@/components/editor/mediaExtensions";
import {
  COLLABORATIVE_UPLOAD_UNAVAILABLE,
  UPLOAD_STALE_MS,
  getUploadManager,
  insertMediaFiles,
} from "@/components/editor/mediaUpload";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import type { UploadFileFn, UploadFileResult } from "@/lib/mediaUpload";

const image = new File(["png"], "cat.png", { type: "image/png" });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function controlledUpload() {
  const calls: { resolve(result: UploadFileResult): void; signal: AbortSignal }[] = [];
  const uploadFile: UploadFileFn = (_file, opts) =>
    new Promise((resolve) => calls.push({ resolve, signal: opts.signal }));
  return { calls, uploadFile };
}

const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

/** Two (or more) collaborative editors whose Y.Docs relay updates to each other. */
function room(count: number, options: Parameters<typeof createMediaExtensions>[0][] = []) {
  const docs = Array.from({ length: count }, () => new Y.Doc());
  for (const from of docs) {
    from.on("update", (update: Uint8Array, origin: unknown) => {
      if (origin === "relay") return;
      for (const to of docs) if (to !== from) Y.applyUpdate(to, update, "relay");
    });
  }
  return docs.map((document, index) => {
    const editor = new Editor({
      extensions: [
        ...createEditorExtensions({ history: false }),
        ...createMediaExtensions(options[index] ?? {}),
        Collaboration.configure({ document }),
      ],
    });
    editors.push(editor);
    return editor;
  });
}

const blocks = (editor: Editor): JSONContent[] => editor.getJSON().content ?? [];
const paste = (editor: Editor, files: File[]) =>
  editor.view.someProp("handlePaste", (handler) =>
    handler(
      editor.view,
      { clipboardData: { files, getData: () => "" } } as unknown as ClipboardEvent,
      Slice.empty,
    ),
  ) ?? false;

describe("C1: shared documents without an upload endpoint", () => {
  it("refuses uploads with an inline notice instead of writing object URLs", async () => {
    const [a, b] = room(2);
    const manager = getUploadManager(a)!;
    expect(manager.unavailableReason).toBe(COLLABORATIVE_UPLOAD_UNAVAILABLE);

    expect(paste(a, [image, image])).toBe(true);
    await flush();
    expect(blocks(a).some((node) => node.type === "image")).toBe(false);
    expect(manager.getNotices()).toEqual([
      expect.objectContaining({ message: COLLABORATIVE_UPLOAD_UNAVAILABLE, fileNames: ["cat.png", "cat.png"] }),
    ]);
    expect(insertMediaFiles(a.view, manager, [image])).toBe(false);

    a.commands.setContent({ type: "doc", content: [{ type: "image" }] });
    expect(manager.uploadToNode(0, image)).toBeNull();
    await flush();
    expect(JSON.stringify(b.getJSON())).not.toContain("blob:");
  });

  it("strips blob: srcs before they reach the Yjs doc, but keeps embeds", async () => {
    const [a, b] = room(2);
    a.commands.setContent({
      type: "doc",
      content: [
        { type: "image", attrs: { src: "blob:http://localhost/abc" } },
        { type: "image", attrs: { src: "https://cdn.test/a.png" } },
      ],
    });
    await flush();
    for (const editor of [a, b]) {
      expect(blocks(editor).slice(0, 2).map((node) => node.attrs?.src)).toEqual([null, "https://cdn.test/a.png"]);
    }
  });

  it("uploads normally when an uploadFile is configured", async () => {
    const { calls, uploadFile } = controlledUpload();
    const [a, b] = room(2, [{ uploadFile }, { uploadFile }]);
    expect(paste(a, [image])).toBe(true);
    calls[0].resolve({ url: "https://cdn.test/cat.png" });
    await flush();
    expect(blocks(b).find((node) => node.type === "image")?.attrs?.src).toBe("https://cdn.test/cat.png");
  });
});

describe("C3: upload placeholders across clients", () => {
  function setup(active: { value: boolean }) {
    const { calls, uploadFile } = controlledUpload();
    const isUploaderActive = () => active.value;
    const [a, b] = room(2, [
      { uploadFile, isUploaderActive },
      { uploadFile, isUploaderActive },
    ]);
    a.commands.setContent({ type: "doc", content: [{ type: "image" }, { type: "paragraph" }] });
    return { a, b, calls };
  }

  it("shows a collaborator's upload as foreign and never overwrites it", async () => {
    const active = { value: true };
    const { a, b, calls } = setup(active);
    const id = getUploadManager(a)!.uploadToNode(0, image)!;
    await flush();

    const remote = blocks(b)[0].attrs!;
    expect(remote).toMatchObject({ uploadId: id, uploaderClientId: expect.any(Number), uploadStartedAt: expect.any(Number) });
    const bManager = getUploadManager(b)!;
    expect(getUploadManager(a)!.placeholderStatus(blocks(a)[0].attrs!).kind).toBe("local");
    expect(bManager.placeholderStatus(remote).kind).toBe("foreign");
    expect(bManager.uploadToNode(0, image)).toBeNull();
    expect(blocks(b)[0].attrs?.uploadId).toBe(id);

    calls[0].resolve({ url: "https://cdn.test/cat.png" });
    await flush();
    expect(blocks(b)[0].attrs).toMatchObject({ src: "https://cdn.test/cat.png", uploadId: null, uploaderClientId: null });
  });

  it("treats a placeholder as stale once its uploader leaves; the late result is then dropped", async () => {
    const active = { value: true };
    const { a, b, calls } = setup(active);
    getUploadManager(a)!.uploadToNode(0, image);
    await flush();

    active.value = false;
    const bManager = getUploadManager(b)!;
    expect(bManager.placeholderStatus(blocks(b)[0].attrs!).kind).toBe("stale");
    const takeover = bManager.uploadToNode(0, image);
    expect(takeover).not.toBeNull();
    await flush();

    // A's upload finishes after B took the block over: A must not overwrite it.
    calls[0].resolve({ url: "https://cdn.test/from-a.png" });
    await flush();
    expect(blocks(a)[0].attrs).toMatchObject({ src: null, uploadId: takeover });
    calls[1].resolve({ url: "https://cdn.test/from-b.png" });
    await flush();
    expect(blocks(a)[0].attrs?.src).toBe("https://cdn.test/from-b.png");
  });

  it("treats a foreign placeholder as stale after UPLOAD_STALE_MS", async () => {
    const { a, b } = setup({ value: true });
    getUploadManager(a)!.uploadToNode(0, image);
    await flush();
    const attrs = blocks(b)[0].attrs!;
    const bManager = getUploadManager(b)!;
    expect(bManager.placeholderStatus(attrs, (attrs.uploadStartedAt as number) + UPLOAD_STALE_MS - 1).kind).toBe(
      "foreign",
    );
    expect(bManager.placeholderStatus(attrs, (attrs.uploadStartedAt as number) + UPLOAD_STALE_MS).kind).toBe(
      "stale",
    );
  });

  it("a placeholder with no task in this tab (e.g. after a reload) is stale and can be filled by drop", async () => {
    const { uploadFile } = controlledUpload();
    const [a] = room(1, [{ uploadFile }]);
    a.commands.setContent({
      type: "doc",
      content: [{ type: "image", attrs: { uploadId: "upload-old", uploaderClientId: 1, uploadStartedAt: 0 } }],
    });
    const manager = getUploadManager(a)!;
    expect(manager.placeholderStatus(blocks(a)[0].attrs!).kind).toBe("stale");
    a.view.posAtCoords = () => ({ pos: 0, inside: 0 });
    const dropped = a.view.someProp("handleDrop", (handler) =>
      handler(
        a.view,
        { dataTransfer: { files: [image] }, clientX: 0, clientY: 0, preventDefault() {} } as unknown as DragEvent,
        Slice.empty,
        false,
      ),
    );
    expect(dropped).toBe(true);
    expect(blocks(a).filter((node) => node.type === "image")).toHaveLength(1);
    expect(blocks(a)[0].attrs?.uploadId).not.toBe("upload-old");
  });
});
