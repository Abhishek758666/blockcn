import type { JSONContent } from "@tiptap/core";
import {
  documentTitle,
  serializeHtmlDocument,
  serializeMarkdown,
  slugifyFilename,
} from "./serialize";
import { collectDrawingDataUrls } from "./excalidraw";

export type ExportFormat = "html" | "markdown";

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
  serializeHtml?: (
    doc: JSONContent,
    title: string,
    drawings: string[],
  ) => string;
  serializeMarkdown?: (doc: JSONContent, drawings: string[]) => string;
  download?: (filename: string, content: string, mime: string) => void;
};

function defaultFilename(title: string, format: ExportFormat): string {
  const slug = slugifyFilename(title);
  return format === "markdown" ? `${slug}.md` : `${slug}.html`;
}

export async function buildHtmlPreview(
  doc: JSONContent,
  handlers: ExportHandlers = {},
): Promise<HtmlPreview> {
  const title = documentTitle(doc);
  const drawings = await collectDrawingDataUrls(doc);
  const toHtml = handlers.serializeHtml ?? serializeHtmlDocument;
  return {
    title,
    filename: (handlers.getFilename ?? defaultFilename)(title, "html"),
    content: toHtml(doc, title, drawings),
  };
}

export async function exportMarkdown(
  doc: JSONContent,
  handlers: ExportHandlers = {},
) {
  const title = documentTitle(doc);
  const filename = (handlers.getFilename ?? defaultFilename)(title, "markdown");
  const drawings = await collectDrawingDataUrls(doc);
  const toMarkdown = handlers.serializeMarkdown ?? serializeMarkdown;
  const download = handlers.download ?? downloadText;
  download(filename, toMarkdown(doc, drawings), "text/markdown");
}
