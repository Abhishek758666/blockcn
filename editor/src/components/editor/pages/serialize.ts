import type { JSONContent } from "@tiptap/core";
import { attrString, escapeHtml } from "../../../lib/export/html";
import type { ExportHtmlCtx, NodeSerializer } from "../../../lib/export/registry";
import { safeUrl } from "../../../lib/mediaUrl";

/** An http(s) or image data URL is a picture; anything else (an emoji) is text, as in the editor's view. */
function iconHtml(icon: string): string {
  const looksLikeUrl = /^(https?:\/\/|data:image\/)/i.test(icon.trim());
  const url = looksLikeUrl ? safeUrl(icon.trim()) : null;
  if (url) return `<img src="${escapeHtml(url)}" alt="" />`;
  const text = icon.trim();
  if (!text || text.length > 8 || /[<>]/.test(text)) return "";
  return `<span>${escapeHtml(text)}</span>`;
}

function pageHtml(node: JSONContent, tagName: string, kind: "mention" | "link"): string {
  const id = escapeHtml(attrString(node, "id") ?? "");
  const title = escapeHtml(attrString(node, "title") ?? "");
  const icon = iconHtml(attrString(node, "icon") ?? "");
  const missing = node.attrs?.missing ? " data-missing=\"\"" : "";
  const marker = kind === "link" ? "data-page-link" : "data-page-mention";
  const className = kind === "link" ? "blockcn-page-link" : "blockcn-page-mention";
  return `<${tagName} class="${className}" ${marker}="" data-page-id="${id}"${missing}>${icon}${title}</${tagName}>`;
}

const pageMention: NodeSerializer<ExportHtmlCtx> = {
  html: (node) => pageHtml(node, "span", "mention"),
};

const pageLink: NodeSerializer<ExportHtmlCtx> = {
  html: (node) => pageHtml(node, "div", "link"),
};

export const pageSerializers = { pageMention, pageLink };
