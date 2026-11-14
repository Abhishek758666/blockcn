import type { Editor, JSONContent } from "@tiptap/core";
import type { Schema } from "@tiptap/pm/model";
import {
  documentTitle,
  serializeHtmlDocument,
  serializeMarkdown,
  slugifyFilename,
} from "./serialize";
import { collectDrawingDataUrls, exportRegistryOf } from "./registry";
import { loadMarkdownManager } from "../../editor-core/markdown/manager";

export type ExportFormat = "html" | "markdown" | (string & {});

export type ExportFormatDefinition = {
  id: string;
  label: string;
  mime: string;
  /** File extension without the leading dot. */
  extension: string;
  serialize: (
    doc: JSONContent,
    context: { title: string; drawings: string[]; editor: Editor },
  ) => string | Promise<string>;
};

export type ExportResult = {
  format: string;
  filename: string;
  content: string;
  /** Set for a Word download. `content` stays empty because the file is binary. */
  bytes?: Uint8Array;
  doc: JSONContent;
};

export type HtmlPreview = {
  filename: string;
  title: string;
  content: string;
};

export function downloadText(filename: string, content: string, mime: string) {
  downloadBlob(filename, new Blob([content], { type: `${mime};charset=utf-8` }));
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export type ExportHandlers = {
  getFilename?: (title: string, format: ExportFormat) => string;
  serializeHtml?: (
    doc: JSONContent,
    title: string,
    drawings: string[],
  ) => string;
  serializeMarkdown?: (doc: JSONContent, drawings: string[]) => string;
  download?: (filename: string, content: string, mime: string) => void;
  /** Extra download formats, each with its own serializer. */
  formats?: readonly ExportFormatDefinition[];
  /** Called with the file contents after a format is built, including HTML and Markdown. */
  onExport?: (result: ExportResult) => void;
  /** `<html lang>`. When omitted, the page's `lang` is used, then `en`. */
  lang?: string;
};

function defaultFilename(title: string, format: ExportFormat): string {
  const slug = slugifyFilename(title);
  return format === "markdown" ? `${slug}.md` : `${slug}.html`;
}

export async function buildHtmlPreview(
  doc: JSONContent,
  handlers: ExportHandlers = {},
  schema?: Schema,
  dir: "ltr" | "rtl" = "ltr",
  editor?: Editor | null,
): Promise<HtmlPreview> {
  const registry = exportRegistryOf(editor);
  const title = documentTitle(doc);
  const drawings = await collectDrawingDataUrls(doc, registry?.collectDrawings);
  const content = handlers.serializeHtml
    ? handlers.serializeHtml(doc, title, drawings)
    : serializeHtmlDocument(doc, title, drawings, schema, dir, handlers.lang, registry?.serializers);
  const preview = {
    title,
    filename: (handlers.getFilename ?? defaultFilename)(title, "html"),
    content,
  };
  handlers.onExport?.({ format: "html", filename: preview.filename, content, doc });
  return preview;
}

export async function exportMarkdown(
  doc: JSONContent,
  handlers: ExportHandlers = {},
  editor?: Editor | null,
) {
  await loadMarkdownManager();
  const registry = exportRegistryOf(editor);
  const title = documentTitle(doc);
  const filename = (handlers.getFilename ?? defaultFilename)(title, "markdown");
  const drawings = await collectDrawingDataUrls(doc, registry?.collectDrawings);
  const content = handlers.serializeMarkdown
    ? handlers.serializeMarkdown(doc, drawings)
    : serializeMarkdown(doc, drawings, editor);
  const download = handlers.download ?? downloadText;
  handlers.onExport?.({ format: "markdown", filename, content, doc });
  download(filename, content, "text/markdown");
}

export { importDocumentFile, importHTML, importMarkdown } from "./import";
