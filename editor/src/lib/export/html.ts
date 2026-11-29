import type { JSONContent } from "@tiptap/core";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function attrString(node: JSONContent, key: string): string | null {
  const value = node.attrs?.[key];
  return typeof value === "string" && value ? value : null;
}

export function attrNumber(node: JSONContent, key: string): number | null {
  const value = node.attrs?.[key];
  return typeof value === "number" ? value : null;
}

export const CSS = {
  body: "font-family:ui-sans-serif,system-ui,sans-serif;color:#111827;line-height:1.65;max-width:720px;margin:0 auto;padding:40px 24px;background:#ffffff",
  h1: "font-size:2em;line-height:1.25;margin:24px 0 12px;font-weight:700",
  h2: "font-size:1.5em;line-height:1.25;margin:20px 0 12px;font-weight:700",
  h3: "font-size:1.25em;line-height:1.25;margin:16px 0 8px;font-weight:600",
  h4: "font-size:1.1em;line-height:1.25;margin:16px 0 8px;font-weight:600",
  h5: "font-size:1em;line-height:1.25;margin:16px 0 8px;font-weight:600",
  h6: "font-size:0.875em;line-height:1.25;margin:16px 0 8px;font-weight:600",
  p: "margin:0 0 16px",
  ul: "margin:0 0 16px;padding-left:24px",
  ol: "margin:0 0 16px;padding-left:24px",
  li: "margin:0",
  blockquote: "margin:0 0 16px;padding-left:12px;border-left:3px solid #cbd5e1;color:#64748b;font-style:italic",
  pre: "margin:0 0 16px;background:#f1f5f9;border-radius:8px;padding:12px 16px;overflow:auto;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:0.875em;white-space:pre-wrap",
  code: "font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:0.875em;background:#f1f5f9;border-radius:4px;padding:2px 6px",
  a: "color:#2563eb;text-decoration:underline",
  img: "max-width:100%;height:auto;display:block;margin:0 0 16px",
  media: "max-width:100%;height:auto;display:block",
  figure: "margin:0 0 16px",
  figcaption: "margin:8px 0 0;font-size:0.875em;color:#64748b;text-align:center",
  audio: "width:100%;margin:0 0 16px",
  iframe: "width:100%;aspect-ratio:16/9;border:0;margin:0 0 16px",
  table: "width:100%;border-collapse:collapse;margin:0 0 16px",
  th: "border:1px solid #cbd5e1;padding:8px 10px;background:#f1f5f9;font-weight:600;text-align:start;vertical-align:top",
  td: "border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top",
  hr: "border:none;border-top:1px solid #cbd5e1;margin:24px 0",
  mark: "background:#fef08a",
  strong: "font-weight:700",
  em: "font-style:italic",
  s: "text-decoration:line-through",
  drawing: "margin:0 0 16px;color:#64748b;font-style:italic",
} as const;

export function tag(name: string, style: string, inner: string, attrs = ""): string {
  return `<${name} style="${style}"${attrs}>${inner}</${name}>`;
}

export function withAlign(style: string, node: JSONContent): string {
  const align = attrString(node, "textAlign") ?? attrString(node, "align") ?? "start";
  return `${style};text-align:${escapeHtml(align)}`;
}

const MEDIA_MARGIN = { left: "0 auto 0 0", center: "0 auto", right: "0 0 0 auto" } as const;

function percent(value: number | null, fallback: number): number {
  if (value == null || Number.isNaN(value)) return fallback;
  return Math.min(100, Math.max(0, value));
}

/** Non-destructive crop and rotation. Empty when the image is uncropped and unrotated. */
export function imageFrameCss(node: JSONContent): string {
  const rotate = attrNumber(node, "rotate") ?? 0;
  const cropX = attrNumber(node, "cropX");
  const cropY = attrNumber(node, "cropY");
  const cropWidth = attrNumber(node, "cropWidth");
  const cropHeight = attrNumber(node, "cropHeight");
  const parts: string[] = [];
  if (rotate) parts.push(`transform:rotate(${Math.round(rotate)}deg)`);
  // Any one value crops. A missing or 0 offset cuts nothing; a missing or 0 size keeps the full edge.
  const cropped = [cropX, cropY, cropWidth, cropHeight].some((value) => value != null && value > 0);
  if (cropped) {
    const x = percent(cropX != null && cropX > 0 ? cropX : null, 0);
    const y = percent(cropY != null && cropY > 0 ? cropY : null, 0);
    const width = percent(cropWidth != null && cropWidth > 0 ? cropWidth : null, 100);
    const height = percent(cropHeight != null && cropHeight > 0 ? cropHeight : null, 100);
    const right = percent(100 - x - width, 0);
    const bottom = percent(100 - y - height, 0);
    parts.push(`clip-path:inset(${y}% ${right}% ${bottom}% ${x}%)`);
  }
  return parts.join(";");
}

/** The crop and rotate declarations as separate style fields, for the live image view. */
export function imageFrameStyle(attrs: Record<string, unknown>): { transform?: string; clipPath?: string } {
  const style: { transform?: string; clipPath?: string } = {};
  for (const part of imageFrameCss({ attrs }).split(";")) {
    const [key, value] = part.split(":");
    if (key === "transform" && value) style.transform = value;
    if (key === "clip-path" && value) style.clipPath = value;
  }
  return style;
}

export function mediaBoxStyle(node: JSONContent, base: string): string {
  const align = attrString(node, "align");
  const margin = MEDIA_MARGIN[align === "left" || align === "right" ? align : "center"];
  const width = attrNumber(node, "width");
  const widthStyle = width && width > 0 ? `;width:${Math.round(width)}px` : "";
  const frame = imageFrameCss(node);
  return `${base};margin:${margin}${widthStyle}${frame ? `;${frame}` : ""}`;
}

export function figure(inner: string, caption: string | null): string {
  const figcaption = caption ? tag("figcaption", CSS.figcaption, escapeHtml(caption)) : "";
  return tag("figure", CSS.figure, inner + figcaption);
}
