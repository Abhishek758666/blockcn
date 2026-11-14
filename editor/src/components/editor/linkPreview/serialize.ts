import type { JSONContent } from "@tiptap/core";
import { attrString, escapeHtml } from "../../../lib/export/html";
import type { ExportHtmlCtx, NodeSerializer } from "../../../lib/export/registry";
import { safeUrl } from "../../../lib/mediaUrl";

function anchor(node: JSONContent, className: string, inner: string): string {
  const url = safeUrl(attrString(node, "url"));
  if (!url) return inner;
  return `<a class="${className}" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
}

const linkMention: NodeSerializer<ExportHtmlCtx> = {
  html(node) {
    const title = escapeHtml(attrString(node, "title") || attrString(node, "url") || "");
    const favicon = safeUrl(attrString(node, "favicon"));
    const icon = favicon ? `<img src="${escapeHtml(favicon)}" alt="" />` : "";
    return anchor(node, "blockcn-link-mention", `${icon}${title}`);
  },
};

const bookmark: NodeSerializer<ExportHtmlCtx> = {
  html(node) {
    const title = escapeHtml(attrString(node, "title") || attrString(node, "url") || "");
    const description = attrString(node, "description");
    const image = safeUrl(attrString(node, "image"));
    const img = image ? `<img src="${escapeHtml(image)}" alt="" />` : "";
    const text = `<strong>${title}</strong>${description ? `<span>${escapeHtml(description)}</span>` : ""}`;
    return anchor(node, "blockcn-bookmark", `${img}${text}`);
  },
};

export const linkPreviewSerializers = { linkMention, bookmark };
