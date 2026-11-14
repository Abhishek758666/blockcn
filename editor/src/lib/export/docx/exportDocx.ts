import type { JSONContent } from "@tiptap/core";
import type { SerializerMap } from "../registry";
import { documentTitle, sanitizeExportUrls, slugifyFilename } from "../serialize";
import { serializeDocx } from "./serializeDocx";

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function exportDocxDocument(
  doc: JSONContent,
  options: { serializers?: SerializerMap; rtl?: boolean } = {},
): Promise<{ filename: string; bytes: Uint8Array; mime: string }> {
  const safe = sanitizeExportUrls(doc);
  const bytes = await serializeDocx(safe, options);
  return {
    filename: `${slugifyFilename(documentTitle(safe))}.docx`,
    bytes,
    mime: DOCX_MIME,
  };
}
