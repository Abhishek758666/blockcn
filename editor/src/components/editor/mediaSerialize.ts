import { formatFileSize } from "../../lib/mediaUpload";
import { parseVideoUrl, safeUrl } from "../../lib/mediaUrl";
import { CSS, attrNumber, attrString, escapeHtml, figure, mediaBoxStyle, tag } from "../../lib/export/html";
import { bindExportRegistry, type SerializerMap } from "../../lib/export/registry";

export const mediaSerializers: SerializerMap = {
  image: {
    html: (node) => {
      const src = safeUrl(attrString(node, "src"));
      if (!src) return "";
      const alt = escapeHtml(attrString(node, "alt") ?? "");
      const img = `<img src="${escapeHtml(src)}" alt="${alt}" style="${mediaBoxStyle(node, CSS.media)}">`;
      return figure(img, attrString(node, "caption"));
    },
  },
  videoBlock: {
    html: (node) => {
      const src = safeUrl(attrString(node, "src"));
      if (!src) return "";
      const embed = parseVideoUrl(src);
      if (embed?.kind === "youtube" || embed?.kind === "vimeo") {
        const style = attrNumber(node, "width") ? mediaBoxStyle(node, `${CSS.iframe};max-width:100%`) : CSS.iframe;
        return `<iframe src="${escapeHtml(embed.embedSrc)}" title="Video" allowfullscreen style="${style}"></iframe>`;
      }
      return figure(`<video src="${escapeHtml(src)}" controls style="${mediaBoxStyle(node, CSS.media)}"></video>`, null);
    },
  },
  audioBlock: {
    html: (node) => {
      const src = safeUrl(attrString(node, "src"));
      if (!src) return "";
      return `<audio src="${escapeHtml(src)}" controls style="${CSS.audio}"></audio>`;
    },
  },
  fileBlock: {
    html: (node) => {
      const raw = attrString(node, "src");
      if (!raw) return "";
      const src = safeUrl(raw);
      const name = escapeHtml(attrString(node, "name") ?? raw);
      const size = attrNumber(node, "size");
      const sizeText = size ? ` (${formatFileSize(size)})` : "";
      const label = src ? tag("a", CSS.a, name, ` href="${escapeHtml(src)}"`) : name;
      return tag("p", CSS.p, label + sizeText);
    },
  },
  linkBlock: {
    html: (node) => {
      const raw = attrString(node, "src");
      if (!raw) return "";
      const src = safeUrl(raw);
      const label = escapeHtml(raw);
      return tag("p", CSS.p, src ? tag("a", CSS.a, label, ` href="${escapeHtml(src)}"`) : label);
    },
  },
  embedFrame: {
    html: (node) => {
      const src = typeof node.attrs?.src === "string" ? node.attrs.src : "";
      if (!src) return "";
      // The live view applies the domain allowlist. Static HTML does not emit an iframe.
      return `<div data-type="embedFrame">${escapeHtml(src)}</div>`;
    },
  },
};

export const mediaExport = bindExportRegistry("media", { serializers: mediaSerializers });
