import type { Editor, JSONContent } from "@tiptap/core";
import type { MarkdownManager } from "@tiptap/markdown";
import { markdownManagerFor } from "../../editor-core/markdown/manager";
import { DOMSerializer, type Schema } from "@tiptap/pm/model";
import { resolvePaletteColor } from "../colorPalette";
import { collectOutline, readOutlineLevels } from "../../editor-core/outline/collectOutline";
import { parseVideoUrl, safeUrl } from "../mediaUrl";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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

const MEDIA_SRC_NODES = new Set(["image", "videoBlock", "audioBlock"]);

/**
 * Drops every URL that `safeUrl` rejects before either exporter sees the doc:
 * unsafe link marks become plain text, unsafe image/video/audio srcs are
 * removed (the block is skipped), and unsafe link/file blocks become a
 * paragraph with their label as text.
 */
export function sanitizeExportUrls(node: JSONContent): JSONContent {
  const next: JSONContent = { ...node };
  if (node.marks) {
    next.marks = node.marks.filter((mark) => mark.type !== "link" || safeUrl(mark.attrs?.href) !== null);
  }
  const src = node.attrs?.src;
  if (node.type && typeof src === "string" && src && safeUrl(src) === null) {
    if (MEDIA_SRC_NODES.has(node.type)) {
      next.attrs = { ...node.attrs, src: null };
    } else if (node.type === "linkBlock" || node.type === "fileBlock") {
      const label = attrString(node, "name") ?? src;
      return { type: "paragraph", content: [{ type: "text", text: label }] };
    }
  }
  if (node.content) next.content = node.content.map(sanitizeExportUrls);
  return next;
}

type SerializeCtx = {
  drawings: string[];
  i: number;
  schema?: Schema;
  root?: JSONContent;
};

/**
 * The schema's own `renderHTML`, which is what `editor.getHTML()` uses.
 * Palette tokens are resolved so a standalone file does not depend on editor CSS.
 */
function nodeHtmlFromSchema(schema: Schema | undefined, node: JSONContent): string {
  if (!schema || !node.type || !schema.nodes[node.type] || typeof document === "undefined") return "";
  try {
    const pmNode = schema.nodeFromJSON(node);
    const container = document.createElement("div");
    container.appendChild(DOMSerializer.fromSchema(schema).serializeNode(pmNode));
    return container.innerHTML.replace(/var\(--blockcn-[a-z0-9-]+\)/g, (token) => resolvePaletteColor(token));
  } catch {
    return "";
  }
}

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
  th: "border:1px solid #cbd5e1;padding:8px 10px;background:#f1f5f9;font-weight:600;text-align:start;vertical-align:top",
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

/** Always explicit, so the export looks the same wherever it's opened; unaligned blocks follow `dir` (start). */
function withAlign(style: string, node: JSONContent): string {
  const align = attrString(node, "textAlign") ?? attrString(node, "align") ?? "start";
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
    case "underline":
      return tag("u", "text-decoration:underline", html);
    case "subscript":
      return tag("sub", "vertical-align:sub", html);
    case "superscript":
      return tag("sup", "vertical-align:super", html);
    case "link": {
      const href = safeUrl(mark.attrs?.href);
      if (!href) return html;
      return tag("a", CSS.a, html, ` href="${escapeHtml(href)}"`);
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

function serializeInlineHtml(nodes: JSONContent[] | undefined, schema?: Schema): string {
  return (nodes ?? [])
    .map((node) => {
      if (node.type === "hardBreak") return "<br>";
      if (node.type === "mention") {
        const label = attrString(node, "label") ?? attrString(node, "id") ?? "";
        return `<span class="mention">@${escapeHtml(label)}</span>`;
      }
      if (node.type === "inlineMath") {
        return `<code>${escapeHtml(attrString(node, "latex") ?? "")}</code>`;
      }
      if (node.type !== "text") {
        const fromSchema = nodeHtmlFromSchema(schema, node);
        if (fromSchema) return fromSchema;
        return serializeInlineHtml(node.content, schema);
      }
      let html = escapeHtml(node.text ?? "");
      for (const mark of node.marks ?? []) html = wrapHtmlMark(html, mark);
      return html;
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
  // A single paragraph stays inline in the <li>; several get their own <p>s so they don't run together.
  const separateParagraphs = inner.filter((child) => child.type === "paragraph").length > 1;
  const html = inner
    .map((child) => {
      if (child.type === "paragraph") {
        const text = serializeInlineHtml(child.content, ctx.schema);
        return separateParagraphs ? tag("p", "margin:0 0 8px", text || "<br>") : text;
      }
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
      const inner = serializeInlineHtml(node.content, ctx.schema);
      return tag("p", withAlign(CSS.p, node), inner || "<br>");
    }
    case "heading": {
      const level = Math.min(Math.max(attrNumber(node, "level") ?? 1, 1), 4);
      const heading = CSS[`h${level}` as "h1" | "h2" | "h3" | "h4"];
      return tag(`h${level}`, withAlign(heading, node), serializeInlineHtml(node.content, ctx.schema));
    }
    case "blockquote":
      return tag("blockquote", CSS.blockquote, serializeBlocksHtml(node.content, ctx));
    case "codeBlock": {
      const language = attrString(node, "language");
      const langAttr = language ? ` data-language="${escapeHtml(language)}"` : "";
      return `<pre style="${CSS.pre}"${langAttr}>${escapeHtml(nodeText(node))}</pre>`;
    }
    case "callout": {
      const emoji = escapeHtml(attrString(node, "emoji") ?? "💡");
      const color = attrString(node, "color") ?? "yellow";
      const background = escapeHtml(resolvePaletteColor(`var(--blockcn-highlight-${color})`));
      return `<aside style="display:flex;gap:8px;background:${background};padding:12px 14px;border-radius:6px;margin:0 0 16px"><span>${emoji}</span><div>${serializeBlocksHtml(node.content, ctx)}</div></aside>`;
    }
    case "toggle": {
      const open = node.attrs?.open !== false;
      return `<details${open ? " open" : ""} style="margin:0 0 16px">${serializeBlocksHtml(node.content, ctx)}</details>`;
    }
    case "columns":
      return `<div style="display:flex;gap:16px;margin:0 0 16px">${serializeBlocksHtml(node.content, ctx)}</div>`;
    case "column": {
      const width = attrNumber(node, "width") ?? 50;
      return `<div style="flex:1 1 ${width}%">${serializeBlocksHtml(node.content, ctx)}</div>`;
    }
    case "blockMath":
      return tag("pre", CSS.pre, escapeHtml(attrString(node, "latex") ?? ""));
    case "tocBlock": {
      const items = ctx.schema && ctx.root
        ? collectOutline(ctx.schema.nodeFromJSON(ctx.root), readOutlineLevels())
        : [];
      const list = items
        .map((item) => `<li style="margin-left:${item.depth * 16}px">${escapeHtml(item.text)}</li>`)
        .join("");
      return `<nav style="margin:0 0 16px"><p style="font-weight:600;margin:0 0 8px">Contents</p><ul style="list-style:none;padding:0;margin:0">${list}</ul></nav>`;
    }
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
      const src = safeUrl(attrString(node, "src"));
      if (!src) return "";
      const alt = escapeHtml(attrString(node, "alt") ?? "");
      const img = `<img src="${escapeHtml(src)}" alt="${alt}" style="${mediaBoxStyle(node, CSS.media)}">`;
      return figure(img, attrString(node, "caption"));
    }
    case "videoBlock": {
      const src = safeUrl(attrString(node, "src"));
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
      const src = safeUrl(attrString(node, "src"));
      if (!src) return "";
      return `<audio src="${escapeHtml(src)}" controls style="${CSS.audio}"></audio>`;
    }
    case "fileBlock": {
      const raw = attrString(node, "src");
      if (!raw) return "";
      const src = safeUrl(raw);
      const name = escapeHtml(attrString(node, "name") ?? raw);
      const size = attrNumber(node, "size");
      const sizeText = size ? ` (${formatFileSize(size)})` : "";
      const label = src ? tag("a", CSS.a, name, ` href="${escapeHtml(src)}"`) : name;
      return tag("p", CSS.p, label + sizeText);
    }
    case "linkBlock": {
      const raw = attrString(node, "src");
      if (!raw) return "";
      const src = safeUrl(raw);
      const label = escapeHtml(raw);
      return tag("p", CSS.p, src ? tag("a", CSS.a, label, ` href="${escapeHtml(src)}"`) : label);
    }
    case "excalidrawBlock": {
      const src = safeUrl(takeDrawing(ctx));
      if (src) {
        return `<img src="${escapeHtml(src)}" alt="Drawing" style="${withAlign(CSS.img, node)}">`;
      }
      return tag("p", CSS.drawing, "Drawing");
    }
    default: {
      // Known nodes stay on the inline-styled path above so a downloaded file
      // looks right without the editor stylesheet, and so media and drawings
      // can become <video>, embeds, and PNGs. `editor.getHTML()` would drop
      // that: media renderHTML is an empty data-div, and palette tokens would
      // not resolve. Nodes this switch does not know use that same renderHTML.
      const fromSchema = nodeHtmlFromSchema(ctx.schema, node);
      if (fromSchema) return fromSchema;
      if (node.content) return serializeBlocksHtml(node.content, ctx);
      return "";
    }
  }
}

/** Gives each drawing block the PNG from `drawings`, in document order. */
function withDrawingSources(doc: JSONContent, drawings: string[]): JSONContent {
  let index = 0;
  const walk = (node: JSONContent): JSONContent => {
    const next: JSONContent = node.content ? { ...node, content: node.content.map(walk) } : { ...node };
    if (next.type !== "excalidrawBlock") return next;
    const src = safeUrl(drawings[index]) ?? "";
    index += 1;
    return { ...next, attrs: { ...next.attrs, exportSrc: src } };
  };
  return walk(doc);
}

/** Longest run of backticks in `text`. */
function longestBacktickRun(text: string): number {
  return Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
}

/** `- ` or `3. `: the marker the list item will get, so its children indent to its content column. */
function listItemMarker(parentNode: JSONContent | undefined, index: number): string | null {
  if (parentNode?.type === "bulletList") return "- ";
  if (parentNode?.type === "orderedList") {
    const type = parentNode.attrs?.type;
    if (type && type !== "1") return null;
    const start = typeof parentNode.attrs?.start === "number" ? parentNode.attrs.start : 1;
    return `${start + index}. `;
  }
  return null;
}

function markdownManager(editor: Editor): MarkdownManager {
  if (editor.markdown) return editor.markdown;
  const manager = markdownManagerFor(editor.extensionManager.extensions);
  if (manager) return manager;
  throw new Error("Markdown is not loaded yet");
}

export function serializeHtmlBody(
  doc: JSONContent,
  drawings: string[] = [],
  schema?: Schema,
): string {
  const safe = sanitizeExportUrls(doc);
  return serializeBlocksHtml(safe.content ?? [safe], { drawings, i: 0, schema, root: safe });
}

/**
 * Markdown from each node's `renderMarkdown`. A node with no serializer becomes
 * an HTML block from its `renderHTML`, so it is not dropped. Pass the editor
 * whose schema registered those serializers.
 */
export function serializeMarkdown(
  doc: JSONContent,
  drawings: string[] = [],
  editor?: Editor | null,
): string {
  if (!editor) return `${nodeText(doc).trim()}\n`;
  const manager = markdownManager(editor);
  const prepared = withDrawingSources(sanitizeExportUrls(doc), drawings);
  const original = manager.renderNodeToMarkdown;
  // Inline code: the backtick run must be longer than any run inside the code
  // (CommonMark), with a space of padding when the code starts or ends with one.
  // encodeTextForMarkdown sees each text node just before its marks open.
  type MarkHooks = {
    encodeTextForMarkdown(text: string, node: JSONContent, parent?: JSONContent): string;
    getMarkOpening(type: string, mark: unknown, mode?: string): string;
    getMarkClosing(type: string, mark: unknown, mode?: string): string;
  };
  const hooks = manager as unknown as MarkHooks;
  const { encodeTextForMarkdown: originalEncode, getMarkOpening: originalOpen, getMarkClosing: originalClose } = hooks;
  let codeFence = "`";
  let codePad = "";
  hooks.encodeTextForMarkdown = function encodeWithCodeFence(text, node, parent) {
    if (node.marks?.some((mark) => mark.type === "code")) {
      const run = longestBacktickRun(text);
      codeFence = "`".repeat(run + 1);
      codePad = run > 0 && /^`|`$/.test(text) ? " " : "";
    }
    return originalEncode.call(manager, text, node, parent);
  };
  hooks.getMarkOpening = function openWithCodeFence(type, mark, mode) {
    if (type === "code" && mode !== "html") return `${codeFence}${codePad}`;
    return originalOpen.call(manager, type, mark, mode);
  };
  hooks.getMarkClosing = function closeWithCodeFence(type, mark, mode) {
    if (type === "code" && mode !== "html") return `${codePad}${codeFence}`;
    return originalClose.call(manager, type, mark, mode);
  };
  const handlerFor = (manager as unknown as { getHandlerForToken(type: string): unknown }).getHandlerForToken.bind(manager);
  manager.renderNodeToMarkdown = function renderWithHtmlFallback(node, parentNode, index, level, meta) {
    // A fence longer than any backtick run in the code, so ``` inside doesn't close it.
    if (node?.type === "codeBlock") {
      const code = nodeText(node);
      const fence = "`".repeat(Math.max(3, longestBacktickRun(code) + 1));
      const language = typeof node.attrs?.language === "string" ? node.attrs.language : "";
      return `${fence}${language}\n${code}\n${fence}`;
    }
    // Children indent to the marker's content column ("1. " is three wide), not a fixed two spaces.
    const marker = node?.type === "listItem" ? listItemMarker(parentNode, index ?? 0) : null;
    if (marker && node.content?.length) {
      const pad = " ".repeat(marker.length);
      const [first, ...rest] = node.content;
      let out = marker + manager.renderNodeToMarkdown(first, node, 0, (level ?? 0) + 1);
      rest.forEach((child, childIndex) => {
        const content = manager.renderNodeToMarkdown(child, node, childIndex + 1, (level ?? 0) + 1) ?? "";
        const indented = content
          .split("\n")
          .map((line) => (line ? pad + line : ""))
          .join("\n");
        out += child.type === "paragraph" ? `\n\n${indented}` : `\n${indented}`;
      });
      return out;
    }
    if (node?.type === "tocBlock") {
      const items = collectOutline(editor.schema.nodeFromJSON(prepared), readOutlineLevels());
      return items.map((item) => `${"  ".repeat(item.depth)}- ${item.text}`).join("\n");
    }
    if (node?.type && node.type !== "text" && !handlerFor(node.type)) {
      const html = nodeHtmlFromSchema(editor.schema, node);
      if (html) return html;
      return nodeText(node);
    }
    return original.call(manager, node, parentNode, index, level, meta);
  };
  try {
    const rendered = manager.serialize(prepared).trim();
    return rendered ? `${rendered}\n` : "\n";
  } finally {
    manager.renderNodeToMarkdown = original;
    hooks.encodeTextForMarkdown = originalEncode;
    hooks.getMarkOpening = originalOpen;
    hooks.getMarkClosing = originalClose;
  }
}

/** `dir` is the editor's reading direction (`editorDirection(editor)`); unaligned text follows it. */
export function serializeHtmlDocument(
  doc: JSONContent,
  title: string,
  drawings: string[] = [],
  schema?: Schema,
  dir: "ltr" | "rtl" = "ltr",
): string {
  const body = serializeHtmlBody(doc, drawings, schema);
  return `<!DOCTYPE html>
<html lang="en" dir="${dir}">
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
