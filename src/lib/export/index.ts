import type { JSONContent } from "@tiptap/core";
import {
  documentTitle,
  serializeHtmlBody,
  serializeHtmlDocument,
  serializeMarkdown,
  slugifyFilename,
} from "./serialize";
import { downloadHtmlAsPdf } from "./pdf";

export type ExportFormat = "pdf" | "html" | "markdown";

export type HtmlPreview = {
  filename: string;
  title: string;
  content: string;
};

export function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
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
  serializeHtml?: (doc: JSONContent, title: string) => string;
  serializeMarkdown?: (doc: JSONContent) => string;
  download?: (filename: string, content: string, mime: string) => void;
  downloadPdf?: (bodyHtml: string, filename: string) => Promise<void> | void;
};

function defaultFilename(title: string, format: ExportFormat): string {
  const slug = slugifyFilename(title);
  if (format === "markdown") return `${slug}.md`;
  if (format === "html") return `${slug}.html`;
  return `${slug}.pdf`;
}

export function buildHtmlPreview(
  doc: JSONContent,
  handlers: ExportHandlers = {},
): HtmlPreview {
  const title = documentTitle(doc);
  const toHtml = handlers.serializeHtml ?? serializeHtmlDocument;
  return {
    title,
    filename: (handlers.getFilename ?? defaultFilename)(title, "html"),
    content: toHtml(doc, title),
  };
}

export async function exportDocument(
  doc: JSONContent,
  format: Exclude<ExportFormat, "html">,
  handlers: ExportHandlers = {},
) {
  const title = documentTitle(doc);
  const filename = (handlers.getFilename ?? defaultFilename)(title, format);
  const toMarkdown = handlers.serializeMarkdown ?? serializeMarkdown;
  const download = handlers.download ?? downloadText;
  const downloadPdf = handlers.downloadPdf ?? downloadHtmlAsPdf;

  if (format === "markdown") {
    download(filename, toMarkdown(doc), "text/markdown");
    return;
  }

  await downloadPdf(serializeHtmlBody(doc), filename);
}
