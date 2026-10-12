import { formatFileSize } from "../../lib/mediaUpload";
import { parseVideoUrl, safeUrl } from "../../lib/mediaUrl";
import { CSS, attrNumber, attrString, escapeHtml, figure, mediaBoxStyle, tag } from "../../lib/export/html";
import { registerSerializer } from "../../lib/export/registry";

registerSerializer("image", {
  html: (node) => {
    const src = safeUrl(attrString(node, "src"));
    if (!src) return "";
    const alt = escapeHtml(attrString(node, "alt") ?? "");
    const img = `<img src="${escapeHtml(src)}" alt="${alt}" style="${mediaBoxStyle(node, CSS.media)}">`;
    return figure(img, attrString(node, "caption"));
  },
});

registerSerializer("videoBlock", {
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
});

registerSerializer("audioBlock", {
  html: (node) => {
    const src = safeUrl(attrString(node, "src"));
    if (!src) return "";
    return `<audio src="${escapeHtml(src)}" controls style="${CSS.audio}"></audio>`;
  },
});

registerSerializer("fileBlock", {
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
});

registerSerializer("linkBlock", {
  html: (node) => {
    const raw = attrString(node, "src");
    if (!raw) return "";
    const src = safeUrl(raw);
    const label = escapeHtml(raw);
    return tag("p", CSS.p, src ? tag("a", CSS.a, label, ` href="${escapeHtml(src)}"`) : label);
  },
});
