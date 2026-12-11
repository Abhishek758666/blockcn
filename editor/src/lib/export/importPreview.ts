import type { Editor, JSONContent } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { loadMarkdownManager, markdownManagerFor, parseMarkdown } from "../../editor-core/markdown/manager";
import { safeUrl } from "../mediaUrl";
import { htmlToDocument } from "./docx/htmlImport";

export interface ImportReport {
  /** Top-level blocks in the imported document. */
  blocks: number;
  /** Unsupported blocks and inlines kept from the file. */
  unknown: number;
  /** Images whose source is a data URL, a blob URL, or an http(s) URL. */
  images: number;
  doc: JSONContent;
}

export type ImportSource =
  | { kind: "markdown"; text: string }
  | { kind: "html"; text: string }
  | { kind: "docx"; file: Blob };

export type ImportMode = "replace" | "insert";

type UploadResult = { url: string };

type ImportedUploader = {
  unavailableReason: string | null;
  upload: (file: File) => Promise<UploadResult>;
};

const REUPLOAD = /^(?:data:|blob:|https?:)/i;

/** Parses a file without changing the document. */
export async function previewImport(editor: Editor, source: ImportSource): Promise<ImportReport> {
  const doc = await sourceToDocument(editor, source);
  return { ...countImport(doc), doc };
}

async function sourceToDocument(editor: Editor, source: ImportSource): Promise<JSONContent> {
  if (source.kind === "docx") {
    const { docxToDocument } = await import("./docx/importDocx");
    return docxToDocument(editor, source.file);
  }
  if (source.kind === "html") return htmlToDocument(editor, source.text);
  if (!markdownManagerFor(editor.extensionManager.extensions)) await loadMarkdownManager();
  const json = parseMarkdown(editor.extensionManager.extensions, source.text, editor.schema);
  if (!json) throw new Error("Markdown did not parse");
  return json;
}

export function countImport(doc: JSONContent): Pick<ImportReport, "blocks" | "unknown" | "images"> {
  let unknown = 0;
  let images = 0;
  const walk = (node: JSONContent) => {
    if (node.type === "unknownBlock" || node.type === "unknownInline") unknown += 1;
    if (node.type === "image" && reuploadable(String(node.attrs?.src ?? ""))) images += 1;
    node.content?.forEach(walk);
  };
  doc.content?.forEach(walk);
  return { blocks: doc.content?.length ?? 0, unknown, images };
}

/**
 * Reads HTML from the clipboard, or plain text as Markdown.
 * Returns null when the browser refuses the read.
 */
export async function clipboardImportSource(): Promise<ImportSource | null> {
  try {
    const clipboard = navigator.clipboard;
    if (!clipboard) return null;
    if (clipboard.read) {
      const items = await clipboard.read();
      for (const item of items) {
        if (!item.types.includes("text/html")) continue;
        const text = await (await item.getType("text/html")).text();
        if (text.trim()) return { kind: "html", text };
      }
      for (const item of items) {
        if (!item.types.includes("text/plain")) continue;
        const text = await (await item.getType("text/plain")).text();
        if (text.trim()) return { kind: "markdown", text };
      }
    }
    if (clipboard.readText) {
      const text = await clipboard.readText();
      if (text.trim()) return { kind: "markdown", text };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Applies a preview. One undo step.
 * When the media add-on can upload, data, blob, and http(s) images go through
 * that uploader first. A failed fetch or upload keeps the original source.
 */
export async function applyImport(editor: Editor, doc: JSONContent, mode: ImportMode): Promise<void> {
  const next = await rewriteImages(editor, doc);
  if (editor.isDestroyed) return;
  const chain = editor.chain().command(({ tr }) => {
    closeHistory(tr);
    return true;
  });
  if (mode === "replace") chain.setContent(next).run();
  else chain.focus().insertContent(next.content ?? []).run();
}

function uploaderFor(editor: Editor): ImportedUploader | null {
  const storage = (editor.storage as unknown as Record<string, { manager?: ImportedUploader } | undefined>).mediaUpload;
  const manager = storage?.manager;
  if (!manager || manager.unavailableReason || typeof manager.upload !== "function") return null;
  return manager;
}

async function rewriteImages(editor: Editor, doc: JSONContent): Promise<JSONContent> {
  const uploader = uploaderFor(editor);
  if (!uploader) return doc;
  const clone = structuredClone(doc);
  const cache = new Map<string, Promise<string | null>>();
  const tasks: Promise<void>[] = [];
  const walk = (node: JSONContent) => {
    const src = node.type === "image" ? String(node.attrs?.src ?? "") : "";
    if (src && reuploadable(src) && node.attrs) {
      const pending = cache.get(src) ?? uploadSrc(uploader, src);
      cache.set(src, pending);
      const attrs = node.attrs;
      tasks.push(
        pending.then((url) => {
          if (url) attrs.src = url;
        }),
      );
    }
    node.content?.forEach(walk);
  };
  walk(clone);
  await Promise.all(tasks);
  return clone;
}

/** data: URLs are re-uploaded only when they are a safe image. http(s) and blob: stay. */
function reuploadable(src: string): boolean {
  if (!REUPLOAD.test(src)) return false;
  if (/^data:/i.test(src)) return safeUrl(src) !== null;
  return true;
}

async function uploadSrc(uploader: ImportedUploader, src: string): Promise<string | null> {
  try {
    const response = await fetch(src);
    if (!response.ok) return null;
    const blob = await response.blob();
    const type = blob.type || "application/octet-stream";
    const ext = type.split("/")[1]?.split("+")[0] || "bin";
    const result = await uploader.upload(new File([blob], `imported.${ext}`, { type }));
    return result.url || null;
  } catch {
    return null;
  }
}
