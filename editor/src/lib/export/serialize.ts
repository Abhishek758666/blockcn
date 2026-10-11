import type { JSONContent } from "@tiptap/core";
import { resolvePaletteColor } from "@/lib/colorPalette";
import { parseVideoUrl } from "@/lib/mediaUrl";
import { formatFileSize } from "@/lib/mediaUpload";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeMd(value: string): string {
  return value.replace(/([\\`*_[\]#])/g, "\\$1");
}

function attrString(node: JSONContent, key: string): string | null {
  const value = node.attrs?.[key];
  return typeof value === "string" && value ? value : null;
}

function attrNumber(node: JSONContent, key: string): number | null {
  const value = node.attrs?.[key];
  return typeof value === "number" ? value : null;
}

export function nodeText(node: JSONContent): string {
  if (node.text) return node.text;
  return (node.content ?? []).map(nodeText).join("");
}

export function documentTitle(doc: JSONContent): string {
  const heading =
    doc.content?.find(
      (node) => node.type === "heading" && node.attrs?.level === 1,
    ) ?? doc.content?.find((node) => node.type === "heading");
  const text = heading ? nodeText(heading).trim() : "";
  return text || "Untitled";
}

export function slugifyFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "untitled";
}

type SerializeCtx = {
  drawings: string[];
  i: number;
};

function takeDrawing(ctx: SerializeCtx): string | null {
  const url = ctx.drawings[ctx.i] ?? "";
  ctx.i += 1;
  return url || null;
}

type Mark = NonNullable<JSONContent["marks"]>[number];

const CSS = {
  body: "font-family:ui-sans-serif,system-ui,sans-serif;color:#111827;line-height:1.65;max-width:720px;margin:0 auto;padding:40px 24px;background:#ffffff",
  h1: "font-size:2em;line-height:1.25;margin:24px 0 12px;font-weight:700",
  h2: "font-size:1.5em;line-height:1.25;margin:20px 0 12px;font-weight:700",
  h3: "font-size:1.25em;line-height:1.25;margin:16px 0 8px;font-weight:600",
  h4: "font-size:1.1em;line-height:1.25;margin:16px 0 8px;font-weight:600",
  p: "margin:0 0 16px",
  ul: "margin:0 0 16px;padding-left:24px",
  ol: "margin:0 0 16px;padding-left:24px",
  li: "margin:0",
  blockquote:
    "margin:0 0 16px;padding-left:12px;border-left:3px solid #cbd5e1;color:#64748b;font-style:italic",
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
  th: "border:1px solid #cbd5e1;padding:8px 10px;background:#f1f5f9;font-weight:600;text-align:left;vertical-align:top",
  td: "border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top",
  hr: "border:none;border-top:1px solid #cbd5e1;margin:24px 0",
  mark: "background:#fef08a",
  strong: "font-weight:700",
  em: "font-style:italic",
  s: "text-decoration:line-through",
  drawing: "margin:0 0 16px;color:#64748b;font-style:italic",
} as const;

function tag(
  name: string,
  style: string,
  inner: string,
  attrs = "",
): string {
  return `<${name} style="${style}"${attrs}>${inner}</${name}>`;
}

function withAlign(style: string, node: JSONContent): string {
  const align = attrString(node, "textAlign") ?? attrString(node, "align");
  if (!align || align === "left") return style;
  return `${style};text-align:${escapeHtml(align)}`;
}

const MEDIA_MARGIN = {
  left: "0 auto 0 0",
  center: "0 auto",
  right: "0 0 0 auto",
} as const;

/** Width and left/center/right placement for a block-level img/video/iframe. */
function mediaBoxStyle(node: JSONContent, base: string): string {
  const align = attrString(node, "align");
  const margin = MEDIA_MARGIN[align === "left" || align === "right" ? align : "center"];
  const width = attrNumber(node, "width");
  const widthStyle = width && width > 0 ? `;width:${Math.round(width)}px` : "";
  return `${base};margin:${margin}${widthStyle}`;
}

/** Wraps a media element in a figure, with a caption when there is one. */
function figure(inner: string, caption: string | null): string {
  const figcaption = caption ? tag("figcaption", CSS.figcaption, escapeHtml(caption)) : "";
  return tag("figure", CSS.figure, inner + figcaption);
}

function wrapHtmlMark(html: string, mark: Mark): string {
  switch (mark.type) {
    case "bold":
      return tag("strong", CSS.strong, html);
    case "italic":
      return tag("em", CSS.em, html);
    case "strike":
      return tag("s", CSS.s, html);
    case "code":
      return tag("code", CSS.code, html);
    case "link": {
      const href = escapeHtml(String(mark.attrs?.href ?? ""));
      return tag("a", CSS.a, html, ` href="${href}"`);
    }
    case "highlight": {
      const color = mark.attrs?.color;
      const style =
        typeof color === "string"
          ? `${CSS.mark};background:${escapeHtml(resolvePaletteColor(color))}`
          : CSS.mark;
      return tag("mark", style, html);
    }
    case "textStyle": {
      const color = mark.attrs?.color;
      if (typeof color !== "string") return html;
      return tag("span", `color:${escapeHtml(resolvePaletteColor(color))}`, html);
    }
    default:
      return html;
  }
}

function wrapMdMark(text: string, mark: Mark): string {
  switch (mark.type) {
    case "bold":
      return `**${text}**`;
    case "italic":
      return `*${text}*`;
    case "strike":
      return `~~${text}~~`;
    case "code":
      return `\`${text.replace(/`/g, "\\`")}\``;
    case "link": {
      const href = String(mark.attrs?.href ?? "");
      return `[${text}](${href})`;
    }
    case "highlight":
      return `==${text}==`;
    default:
      return text;
  }
}

function serializeInlineHtml(nodes: JSONContent[] | undefined): string {
  return (nodes ?? [])
    .map((node) => {
      if (node.type === "hardBreak") return "<br>";
      if (node.type !== "text") return serializeInlineHtml(node.content);
      let html = escapeHtml(node.text ?? "");
      for (const mark of node.marks ?? []) html = wrapHtmlMark(html, mark);
      return html;
    })
    .join("");
}

function serializeInlineMd(nodes: JSONContent[] | undefined): string {
  return (nodes ?? [])
    .map((node) => {
      if (node.type === "hardBreak") return "  \n";
      if (node.type !== "text") return serializeInlineMd(node.content);
      const raw = node.text ?? "";
      const hasCode = node.marks?.some((mark) => mark.type === "code");
      let text = hasCode ? raw : escapeMd(raw);
      for (const mark of node.marks ?? []) text = wrapMdMark(text, mark);
      return text;
    })
    .join("");
}

function serializeBlocksHtml(
  nodes: JSONContent[] | undefined,
  ctx: SerializeCtx,
): string {
  return (nodes ?? []).map((node) => serializeBlockHtml(node, ctx)).filter(Boolean).join("\n");
}

function serializeListItemHtml(item: JSONContent, ctx: SerializeCtx): string {
  const inner = item.content ?? [];
  const html = inner
    .map((child) => {
      if (child.type === "paragraph") return serializeInlineHtml(child.content);
      return serializeBlockHtml(child, ctx);
    })
    .filter(Boolean)
    .join("");
  const checked = item.attrs?.checked;
  if (typeof checked === "boolean") {
    return tag(
      "li",
      `${CSS.li};list-style:none`,
      `<input type="checkbox" disabled${checked ? " checked" : ""}> ${html}`,
    );
  }
  return tag("li", CSS.li, html);
}

function serializeBlockHtml(node: JSONContent, ctx: SerializeCtx): string {
  switch (node.type) {
    case "doc":
      return serializeBlocksHtml(node.content, ctx);
    case "paragraph": {
      const inner = serializeInlineHtml(node.content);
      return tag("p", withAlign(CSS.p, node), inner || "<br>");
    }
    case "heading": {
      const level = Math.min(Math.max(attrNumber(node, "level") ?? 1, 1), 4);
      const heading = CSS[`h${level}` as "h1" | "h2" | "h3" | "h4"];
      return tag(`h${level}`, withAlign(heading, node), serializeInlineHtml(node.content));
    }
    case "blockquote":
      return tag("blockquote", CSS.blockquote, serializeBlocksHtml(node.content, ctx));
    case "codeBlock":
      return tag("pre", CSS.pre, escapeHtml(nodeText(node)));
    case "horizontalRule":
      return `<hr style="${CSS.hr}">`;
    case "bulletList":
      return tag(
        "ul",
        CSS.ul,
        (node.content ?? []).map((item) => serializeListItemHtml(item, ctx)).join(""),
      );
    case "orderedList": {
      const start = attrNumber(node, "start");
      const startAttr = start && start !== 1 ? ` start="${start}"` : "";
      return tag(
        "ol",
        CSS.ol,
        (node.content ?? []).map((item) => serializeListItemHtml(item, ctx)).join(""),
        startAttr,
      );
    }
    case "taskList":
      return tag(
        "ul",
        `${CSS.ul};list-style:none;padding-left:4px`,
        (node.content ?? []).map((item) => serializeListItemHtml(item, ctx)).join(""),
      );
    case "taskItem":
    case "listItem":
      return serializeListItemHtml(node, ctx);
    case "table":
      return tag(
        "table",
        CSS.table,
        (node.content ?? []).map((row) => serializeBlockHtml(row, ctx)).join(""),
      );
    case "tableRow":
      return `<tr>${(node.content ?? []).map((cell) => serializeBlockHtml(cell, ctx)).join("")}</tr>`;
    case "tableHeader":
      return tag("th", CSS.th, serializeBlocksHtml(node.content, ctx));
    case "tableCell":
      return tag("td", CSS.td, serializeBlocksHtml(node.content, ctx));
    case "image": {
      const src = attrString(node, "src");
      if (!src) return "";
      const alt = escapeHtml(attrString(node, "alt") ?? "");
      const img = `<img src="${escapeHtml(src)}" alt="${alt}" style="${mediaBoxStyle(node, CSS.media)}">`;
      return figure(img, attrString(node, "caption"));
    }
    case "videoBlock": {
      const src = attrString(node, "src");
      if (!src) return "";
      const embed = parseVideoUrl(src);
      if (embed?.kind === "youtube" || embed?.kind === "vimeo") {
        const style = attrNumber(node, "width")
          ? mediaBoxStyle(node, `${CSS.iframe};max-width:100%`)
          : CSS.iframe;
        return `<iframe src="${escapeHtml(embed.embedSrc)}" title="Video" allowfullscreen style="${style}"></iframe>`;
      }
      return figure(
        `<video src="${escapeHtml(src)}" controls style="${mediaBoxStyle(node, CSS.media)}"></video>`,
        null,
      );
    }
    case "audioBlock": {
      const src = attrString(node, "src");
      if (!src) return "";
      return `<audio src="${escapeHtml(src)}" controls style="${CSS.audio}"></audio>`;
    }
    case "fileBlock": {
      const src = attrString(node, "src");
      if (!src) return "";
      const name = escapeHtml(attrString(node, "name") ?? src);
      const size = attrNumber(node, "size");
      const sizeText = size ? ` (${formatFileSize(size)})` : "";
      return tag("p", CSS.p, tag("a", CSS.a, name, ` href="${escapeHtml(src)}"`) + sizeText);
    }
    case "linkBlock": {
      const src = attrString(node, "src");
      if (!src) return "";
      const safe = escapeHtml(src);
      return tag("p", CSS.p, tag("a", CSS.a, safe, ` href="${safe}"`));
    }
    case "excalidrawBlock": {
      const src = takeDrawing(ctx);
      if (src) {
        return `<img src="${src}" alt="Drawing" style="${withAlign(CSS.img, node)}">`;
      }
      return tag("p", CSS.drawing, "Drawing");
    }
    default:
      if (node.content) return serializeBlocksHtml(node.content, ctx);
      return "";
  }
}

function serializeBlocksMd(
  nodes: JSONContent[] | undefined,
  ctx: SerializeCtx,
  indent = "",
): string {
  return (nodes ?? [])
    .map((node) => serializeBlockMd(node, ctx, indent))
    .filter(Boolean)
    .join("\n\n");
}

function serializeListMd(
  node: JSONContent,
  ctx: SerializeCtx,
  ordered: boolean,
  indent: string,
): string {
  const start = attrNumber(node, "start") ?? 1;
  return (node.content ?? [])
    .map((item, index) => {
      const checked = item.attrs?.checked;
      const marker =
        typeof checked === "boolean"
          ? `- [${checked ? "x" : " "}] `
          : ordered
            ? `${start + index}. `
            : "- ";
      const children = item.content ?? [];
      const lines: string[] = [];
      for (const child of children) {
        if (child.type === "paragraph") {
          lines.push(indent + marker + serializeInlineMd(child.content));
        } else if (
          child.type === "bulletList" ||
          child.type === "orderedList" ||
          child.type === "taskList"
        ) {
          lines.push(serializeBlockMd(child, ctx, indent + "  "));
        } else {
          const nested = serializeBlockMd(child, ctx, indent + "  ");
          if (nested) lines.push(nested);
        }
      }
      if (!lines.length) lines.push(indent + marker.trimEnd());
      return lines.join("\n");
    })
    .join("\n");
}

function serializeTableMd(node: JSONContent): string {
  const rows = node.content ?? [];
  const cellsOf = (row: JSONContent) =>
    (row.content ?? []).map((cell) =>
      nodeText(cell).replace(/\|/g, "\\|").replace(/\n/g, " ").trim(),
    );
  const rendered = rows.map((row) => `| ${cellsOf(row).join(" | ")} |`);
  if (!rendered.length) return "";
  const colCount = Math.max(1, rows[0]?.content?.length ?? 1);
  const divider = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
  if (rendered.length === 1) return [rendered[0], divider].join("\n");
  return [rendered[0], divider, ...rendered.slice(1)].join("\n");
}

function serializeBlockMd(
  node: JSONContent,
  ctx: SerializeCtx,
  indent = "",
): string {
  switch (node.type) {
    case "doc":
      return serializeBlocksMd(node.content, ctx);
    case "paragraph":
      return indent + serializeInlineMd(node.content);
    case "heading": {
      const level = Math.min(Math.max(attrNumber(node, "level") ?? 1, 1), 4);
      return `${indent}${"#".repeat(level)} ${serializeInlineMd(node.content)}`;
    }
    case "blockquote": {
      const inner = serializeBlocksMd(node.content, ctx);
      return inner
        .split("\n")
        .map((line) => `${indent}> ${line}`)
        .join("\n");
    }
    case "codeBlock": {
      const lang = attrString(node, "language") ?? "";
      return `${indent}\`\`\`${lang}\n${nodeText(node)}\n${indent}\`\`\``;
    }
    case "horizontalRule":
      return `${indent}---`;
    case "bulletList":
      return serializeListMd(node, ctx, false, indent);
    case "orderedList":
      return serializeListMd(node, ctx, true, indent);
    case "taskList":
      return serializeListMd(node, ctx, false, indent);
    case "table":
      return serializeTableMd(node);
    case "image": {
      const src = attrString(node, "src");
      if (!src) return "";
      const alt = attrString(node, "alt") ?? "";
      const caption = attrString(node, "caption");
      const title = caption ? ` "${caption.replace(/(["\\])/g, "\\$1")}"` : "";
      return `${indent}![${alt}](${src}${title})`;
    }
    case "fileBlock": {
      const src = attrString(node, "src");
      if (!src) return "";
      const name = attrString(node, "name") ?? src;
      const size = attrNumber(node, "size");
      return `${indent}[${name}](${src})${size ? ` (${formatFileSize(size)})` : ""}`;
    }
    case "videoBlock":
    case "audioBlock":
    case "linkBlock": {
      const src = attrString(node, "src");
      if (!src) return "";
      const name = attrString(node, "name") ?? src;
      return `${indent}[${name}](${src})`;
    }
    case "excalidrawBlock": {
      const src = takeDrawing(ctx);
      if (src) return `${indent}![Drawing](${src})`;
      return `${indent}*[Drawing]*`;
    }
    default:
      if (node.content) return serializeBlocksMd(node.content, ctx, indent);
      return "";
  }
}

export function serializeHtmlBody(
  doc: JSONContent,
  drawings: string[] = [],
): string {
  return serializeBlocksHtml(doc.content ?? [doc], { drawings, i: 0 });
}

export function serializeMarkdown(
  doc: JSONContent,
  drawings: string[] = [],
): string {
  return serializeBlocksMd(doc.content ?? [doc], { drawings, i: 0 }).trim() + "\n";
}

export function serializeHtmlDocument(
  doc: JSONContent,
  title: string,
  drawings: string[] = [],
): string {
  const body = serializeHtmlBody(doc, drawings);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
</head>
<body style="${CSS.body}">
${body}
</body>
</html>
`;
}
