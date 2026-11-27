import { mergeAttributes } from "@tiptap/core";
import { escapeHtml } from "../../lib/export/html";
import { safeUrl } from "../../lib/mediaUrl";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { withBlockBoundary } from "../../components/editor/blockErrorBoundary";
import { defineBlockcnNode } from "../../editor-core/schema/blockcnNode";
import { EmbedFrameView } from "./EmbedFrameView";

export interface EmbedFrameOptions {
  /** Hosts that may be shown in an iframe. Subdomains count. Empty embeds nothing. */
  allowlist: string[];
}

export const EmbedFrame = defineBlockcnNode<EmbedFrameOptions>({
  name: "embedFrame",
  blockcn: { hideTextToolbar: true },
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addOptions() {
    return { allowlist: [] };
  },
  addAttributes() {
    return {
      src: {
        default: null as string | null,
        parseHTML: (element) => element.getAttribute("data-src"),
        renderHTML: (attributes) => (attributes.src ? { "data-src": attributes.src } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="embedFrame"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-type": "embedFrame" }, HTMLAttributes)];
  },
  // An empty div is invisible in a Markdown viewer: carry a link, and the div still re-imports as an embed.
  renderMarkdown(node) {
    const src = typeof node.attrs?.src === "string" ? node.attrs.src : "";
    if (!src) return "";
    const safe = safeUrl(src);
    const attr = escapeHtml(src);
    const link = safe ? `<a href="${escapeHtml(safe)}">${attr}</a>` : attr;
    return `<div data-type="embedFrame" data-src="${attr}">${link}</div>`;
  },
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(EmbedFrameView), { as: "div" });
  },
});
