import { useCallback, useRef, useState } from "react";
import type { Editor, JSONContent } from "@tiptap/core";
import {
  buildHtmlPreview,
  downloadBlob,
  downloadText,
  exportMarkdown,
  type ExportFormat,
  type ExportHandlers,
  type HtmlPreview,
} from "../../lib/export";
import { collectDrawingDataUrls, exportRegistryOf, prepareExportDoc } from "../../lib/export/registry";
import { printHtmlDocument } from "../../lib/export/docx/printDocument";
import {
  applyImport,
  clipboardImportSource,
  previewImport,
  type ImportMode,
  type ImportReport,
} from "../../lib/export/importPreview";
import { documentTitle, serializeHtmlBody, slugifyFilename } from "../../lib/export/serialize";
import { editorDirection } from "../../editor-core/direction";

export type UseExportOptions = ExportHandlers;

/**
 * HTML for a block the editor has not painted yet (below the fold, still a
 * placeholder): the add-on's `paint` when it has one (math renders KaTeX),
 * otherwise this editor's serializers, with drawings rendered to images.
 */
async function renderUnpaintedNode(editor: Editor, node: JSONContent, inline: boolean): Promise<string | null> {
  const registry = exportRegistryOf(editor);
  const paint = node.type ? registry?.serializers[node.type]?.paint : undefined;
  if (paint) return paint(node, inline);
  const doc: JSONContent = { type: "doc", content: [inline ? { type: "paragraph", content: [node] } : node] };
  const drawings = await collectDrawingDataUrls(doc, registry?.collectDrawings);
  const html = serializeHtmlBody(doc, drawings, editor.schema, registry?.serializers);
  if (!inline) return html;
  // The inline node's own markup, without the paragraph it was wrapped in.
  const holder = document.createElement("div");
  holder.innerHTML = html;
  return holder.firstElementChild?.innerHTML ?? html;
}

/** The on-screen editor, when this page can paint it. A custom HTML serializer still wins. */
async function visualHtml(editor: Editor, title: string, lang?: string): Promise<string | null> {
  if (editor.isDestroyed) return null;
  const root = editor.view?.dom;
  if (!root?.isConnected) return null;
  try {
    const { snapshotEditorDocument } = await import("../../lib/export/snapshotEditor");
    if (editor.isDestroyed || !root.isConnected) return null;
    return await snapshotEditorDocument(root, {
      title,
      dir: editorDirection(editor),
      lang,
      renderNode: (node, inline) => renderUnpaintedNode(editor, node, inline),
      // A block whose add-on can paint it (math, a whiteboard) always comes from that.
      alwaysRender: (node) => Boolean(node.type && exportRegistryOf(editor)?.serializers[node.type]?.paint),
    });
  } catch (error) {
    console.error("Visual export failed", error);
    return null;
  }
}

/**
 * Document export. Pass custom serialize/download handlers to swap
 * behavior without changing the menu UI.
 */
export function useExport(
  editor: Editor | null,
  options: UseExportOptions = {},
) {
  const [pending, setPending] = useState<ExportFormat | null>(null);
  const [htmlPreview, setHtmlPreview] = useState<HtmlPreview | null>(null);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);
  const pendingRef = useRef(false);
  const optionsRef = useRef(options);
  // eslint-disable-next-line react-hooks/refs -- latest-value ref: written each render, read only in effects and event handlers
  optionsRef.current = options;

  const exportAs = useCallback(
    async (format: ExportFormat) => {
      if (!editor || pendingRef.current) return;
      pendingRef.current = true;
      setPending(format);
      try {
        const json = prepareExportDoc(editor, editor.getJSON());
        const options = optionsRef.current;
        const custom = options.formats?.find((item) => item.id === format);
        if (custom) {
          const title = documentTitle(json);
          const drawings = await collectDrawingDataUrls(json, exportRegistryOf(editor)?.collectDrawings);
          const content = await custom.serialize(json, { title, drawings, editor });
          const filename = options.getFilename
            ? options.getFilename(title, custom.id)
            : `${slugifyFilename(title)}.${custom.extension}`;
          options.onExport?.({ format: custom.id, filename, content, doc: json });
          (options.download ?? downloadText)(filename, content, custom.mime);
          return;
        }
        if (format === "html") {
          const visual = options.serializeHtml ? null : await visualHtml(editor, documentTitle(json), options.lang);
          if (visual) {
            const filename = options.getFilename ? options.getFilename(documentTitle(json), "html") : `${slugifyFilename(documentTitle(json))}.html`;
            options.onExport?.({ format: "html", filename, content: visual, doc: json });
            setHtmlPreview({ filename, title: documentTitle(json), content: visual });
            return;
          }
          setHtmlPreview(await buildHtmlPreview(json, options, editor.schema, editorDirection(editor), editor));
          return;
        }
        if (format === "docx") {
          const { exportDocxDocument } = await import("../../lib/export/docx/exportDocx");
          const result = await exportDocxDocument(json, {
            serializers: exportRegistryOf(editor)?.serializers,
            rtl: editorDirection(editor) === "rtl",
          });
          const filename = options.getFilename ? options.getFilename(documentTitle(json), "docx") : result.filename;
          options.onExport?.({ format: "docx", filename, content: "", bytes: result.bytes, doc: json });
          downloadBlob(filename, new Blob([result.bytes.slice()], { type: result.mime }));
          return;
        }
        if (format === "pdf") {
          const title = documentTitle(json);
          const visual = options.serializeHtml ? null : await visualHtml(editor, title, options.lang);
          const preview = visual
            ? {
                filename: options.getFilename ? options.getFilename(title, "html") : `${slugifyFilename(title)}.html`,
                content: visual,
              }
            : await buildHtmlPreview(json, options, editor.schema, editorDirection(editor), editor);
          options.onExport?.({
            format: "pdf",
            filename: preview.filename.replace(/\.html$/, ".pdf"),
            content: preview.content,
            doc: json,
          });
          printHtmlDocument(preview.content);
          return;
        }
        await exportMarkdown(json, options, editor);
      } catch (error) {
        console.error("Export failed", error);
      } finally {
        pendingRef.current = false;
        setPending(null);
      }
    },
    [editor],
  );

  const closeHtmlPreview = useCallback(() => setHtmlPreview(null), []);

  const downloadHtmlPreview = useCallback(() => {
    if (!htmlPreview) return;
    const download = optionsRef.current.download ?? downloadText;
    download(htmlPreview.filename, htmlPreview.content, "text/html");
  }, [htmlPreview]);

  const showImport = useCallback(
    async (load: () => Promise<ImportReport>) => {
      if (!editor || pendingRef.current) return;
      pendingRef.current = true;
      try {
        setImportReport(await load());
      } catch (error) {
        console.error("Import failed", error);
      } finally {
        pendingRef.current = false;
      }
    },
    [editor],
  );

  const importFile = useCallback(
    async (file: File) => {
      if (!editor) return;
      const name = file.name.toLowerCase();
      const docx = name.endsWith(".docx") || file.type.includes("wordprocessingml");
      const html = name.endsWith(".html") || name.endsWith(".htm");
      await showImport(async () => {
        if (docx) return previewImport(editor, { kind: "docx", file });
        const text = await file.text();
        return previewImport(editor, html ? { kind: "html", text } : { kind: "markdown", text });
      });
    },
    [editor, showImport],
  );

  const importClipboard = useCallback(async () => {
    if (!editor) return;
    const source = await clipboardImportSource();
    if (!source) return;
    await showImport(() => previewImport(editor, source));
  }, [editor, showImport]);

  const closeImport = useCallback(() => setImportReport(null), []);

  const confirmImport = useCallback(
    async (mode: ImportMode) => {
      if (!editor || !importReport || pendingRef.current) return;
      pendingRef.current = true;
      try {
        await applyImport(editor, importReport.doc, mode);
        setImportReport(null);
      } catch (error) {
        console.error("Import failed", error);
      } finally {
        pendingRef.current = false;
      }
    },
    [editor, importReport],
  );

  return {
    pending,
    htmlPreview,
    closeHtmlPreview,
    downloadHtmlPreview,
    exportAs,
    importFile,
    importClipboard,
    importReport,
    closeImport,
    confirmImport,
    exportHtml: () => exportAs("html"),
    exportMarkdown: () => exportAs("markdown"),
  };
}
