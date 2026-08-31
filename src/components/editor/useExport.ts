import { useCallback, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import {
  buildHtmlPreview,
  downloadText,
  exportMarkdown,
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
      pendingRef.current = true;
      setPending(format);
      try {
        const json = editor.getJSON();
        if (format === "html") {
          setHtmlPreview(await buildHtmlPreview(json, optionsRef.current));
          return;
        }
        await exportMarkdown(json, optionsRef.current);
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

  return {
    pending,
    htmlPreview,
    closeHtmlPreview,
    downloadHtmlPreview,
    exportAs,
    exportHtml: () => exportAs("html"),
    exportMarkdown: () => exportAs("markdown"),
  };
}
