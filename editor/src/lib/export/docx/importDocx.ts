import type { Editor, JSONContent } from "@tiptap/core";
import { htmlToDocument } from "./htmlImport";

export { markUnknownHtml, prepareWordHtml } from "./htmlImport";

type MammothApi = {
  convertToHtml: (input: { arrayBuffer?: ArrayBuffer; buffer?: Uint8Array }) => Promise<{ value: string }>;
};

/** Node's mammoth reads `buffer`. The browser build reads `arrayBuffer`. */
function wordInput(arrayBuffer: ArrayBuffer): { buffer: Uint8Array } | { arrayBuffer: ArrayBuffer } {
  if (typeof process !== "undefined" && process.versions?.node) return { buffer: Buffer.from(arrayBuffer) };
  return { arrayBuffer };
}

async function loadMammoth(): Promise<MammothApi> {
  const loaded = (await import("mammoth")) as MammothApi & { default?: MammothApi };
  const api = typeof loaded.convertToHtml === "function" ? loaded : loaded.default;
  if (!api?.convertToHtml) throw new Error("mammoth did not load");
  return api;
}

/** Word file as editor JSON. Does not change the document. */
export async function docxToDocument(editor: Editor, file: Blob): Promise<JSONContent> {
  const mammoth = await loadMammoth();
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml(wordInput(arrayBuffer));
  return htmlToDocument(editor, result.value);
}

/**
 * Replaces the document with a Word file. One undo step.
 * Unknown parts stay unsupported blocks.
 */
export async function importDocxFile(editor: Editor, file: Blob): Promise<void> {
  const json = await docxToDocument(editor, file);
  if (!editor.isDestroyed) editor.commands.setContent(json);
}
