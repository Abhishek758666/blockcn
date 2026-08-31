import { useCallback, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import {
  buildHtmlPreview,
  downloadText,
  exportDocument,
  type ExportFormat,
  type ExportHandlers,
  type HtmlPreview,
} from "@/lib/export";

export type UseExportOptions = ExportHandlers;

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
  const pendingRef = useRef(false);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const exportAs = useCallback(
    async (format: ExportFormat) => {
      if (!editor || pendingRef.current) return;
      if (format === "html") {
        setHtmlPreview(buildHtmlPreview(editor.getJSON(), optionsRef.current));
        return;
      }
      pendingRef.current = true;
      setPending(format);
      try {
        await exportDocument(editor.getJSON(), format, optionsRef.current);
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

  return {
    pending,
    htmlPreview,
    closeHtmlPreview,
    downloadHtmlPreview,
    exportAs,
    exportPdf: () => exportAs("pdf"),
    exportHtml: () => exportAs("html"),
    exportMarkdown: () => exportAs("markdown"),
  };
}
