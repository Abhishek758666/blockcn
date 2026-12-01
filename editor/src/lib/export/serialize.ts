import type { Editor, JSONContent } from "@tiptap/core";
import type { MarkdownManager } from "@tiptap/markdown";
import { markdownManagerFor } from "../../editor-core/markdown/manager";
import { mergeExportRegistries, serializerFor, type ExportHtmlCtx, type SerializerMap } from "./registry";
import { DOMSerializer, type Schema } from "@tiptap/pm/model";
import { exportCssColor, resolvePaletteColor } from "../colorPalette";
import { CALLOUT_COLORS } from "../../editor-core/schema/callout";
import { mentionColor, mentionExportStyle } from "../mentionColor";
import { collectOutline, tocLevels } from "../../editor-core/outline/collectOutline";
import { encodeMarkdownLinks, safeUrl } from "../mediaUrl";
import { CSS, attrNumber, attrString, escapeHtml, tag, withAlign } from "./html";
import { codeFenceInfo } from "../../components/editor/blocks/codeAttrs";
import { PRINT_DOCUMENT_CSS } from "./docx/printDocument";

export { CSS, attrNumber, attrString, escapeHtml, figure, mediaBoxStyle, tag, withAlign } from "./html";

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

export type SerializeCtx = ExportHtmlCtx & {
  /** This editor's serializers. A miss falls back to the deprecated global. */
  registry?: SerializerMap;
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

export function takeDrawing(ctx: SerializeCtx): string | null {
  const url = ctx.drawings[ctx.i] ?? "";
  ctx.i += 1;
  return url || null;
}

type Mark = NonNullable<JSONContent["marks"]>[number];

function wrapHtmlMark(html: string, mark: Mark, schema?: Schema): string {
  if (schema && !schema.marks[mark.type]) return html;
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
    // Pending suggestions stay visible as changes, not as plain text.
    case "suggestionInsert":
    case "suggestionDelete": {
      const name = typeof mark.attrs?.authorName === "string" ? mark.attrs.authorName : "";
      const title = name ? ` title="${escapeHtml(`Suggested by ${name}`)}"` : "";
      return mark.type === "suggestionInsert"
        ? tag("ins", "background:#dcfce7;text-decoration:underline", html, title)
        : tag("del", "background:#fee2e2;text-decoration:line-through", html, title);
    }
    case "highlight": {
      const color = exportCssColor(mark.attrs?.color);
      const style = color ? `${CSS.mark};background:${escapeHtml(color)}` : CSS.mark;
      return tag("mark", style, html);
    }
    case "textStyle": {
      const color = exportCssColor(mark.attrs?.color);
      if (!color) return html;
      return tag("span", `color:${escapeHtml(color)}`, html);
    }
    default:
      return html;
  }
}

const SUGGESTION_MARKS = new Set(["suggestionInsert", "suggestionDelete"]);

/** True when a code block holds text with a pending insertion or deletion. */
function codeHasSuggestions(node: JSONContent): boolean {
  return (node.content ?? []).some((child) => child.marks?.some((mark) => SUGGESTION_MARKS.has(mark.type)));
}

/**
 * Code text for `<pre>`, escaped. Pending suggestions stay visible as `<ins>`/`<del>`,
 * as in the rest of the export; code blocks take no other marks.
 */
function codeHtml(node: JSONContent, schema?: Schema, plain = false): string {
  return (node.content ?? [])
    .map((child) => {
      const text = escapeHtml(child.text ?? "");
      return (child.marks ?? [])
        .filter((mark) => SUGGESTION_MARKS.has(mark.type))
        .reduce((html, mark) => {
          // Markdown writes inline suggestions as bare <ins>/<del>; HTML export styles them.
          if (plain) return mark.type === "suggestionInsert" ? `<ins>${html}</ins>` : `<del>${html}</del>`;
          return wrapHtmlMark(html, mark, schema);
        }, text);
    })
    .join("");
}

export function serializeInlineHtml(nodes: JSONContent[] | undefined, schema?: Schema, ctx?: SerializeCtx): string {
  return (nodes ?? [])
    .map((node) => {
      if (ctx && node.type) {
        const registered = serializerFor<SerializeCtx>(node.type, ctx.registry)?.html;
        if (registered) return registered(node, ctx);
      }
      if (node.type === "hardBreak") return "<br>";
      if (node.type === "mention") {
        const label = attrString(node, "label") ?? attrString(node, "id") ?? "";
        const id = attrString(node, "id") ?? label;
        const color = mentionColor(id);
        return `<span class="mention" data-color="${color}" style="${mentionExportStyle(id)}">@${escapeHtml(label)}</span>`;
      }
      if (node.type === "inlineMath") {
        return `<code>${escapeHtml(attrString(node, "latex") ?? "")}</code>`;
      }
      if (node.type !== "text") {
        const fromSchema = nodeHtmlFromSchema(schema, node);
        if (fromSchema) return fromSchema;
        return serializeInlineHtml(node.content, schema, ctx);
      }
      let html = escapeHtml(node.text ?? "");
      for (const mark of node.marks ?? []) html = wrapHtmlMark(html, mark, schema);
      return html;
    })
    .join("");
}

export function serializeBlocksHtml(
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
        const text = serializeInlineHtml(child.content, ctx.schema, ctx);
        return separateParagraphs ? tag("p", "margin:0 0 8px", text || "<br>") : text;
      }
      return serializeBlockHtml(child, ctx);
    })
    .filter(Boolean)
    .join("");
  const checked = item.attrs?.checked;
  const style = withAlign(typeof checked === "boolean" ? `${CSS.li};list-style:none` : CSS.li, item);
  if (typeof checked === "boolean") {
    return tag("li", style, `<input type="checkbox" disabled${checked ? " checked" : ""}> ${html}`);
  }
  return tag("li", style, html);
}

const CORE_HTML: Record<string, (node: JSONContent, ctx: SerializeCtx) => string> = {
  doc: (node, ctx) => serializeBlocksHtml(node.content, ctx),
  paragraph: (node, ctx) => {
    const inner = serializeInlineHtml(node.content, ctx.schema, ctx);
    return tag("p", withAlign(CSS.p, node), inner || "<br>");
  },
  heading: (node, ctx) => {
    const level = Math.min(Math.max(attrNumber(node, "level") ?? 1, 1), 6);
    const heading = CSS[`h${level}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6"];
    return tag(`h${level}`, withAlign(heading, node), serializeInlineHtml(node.content, ctx.schema, ctx));
  },
  blockquote: (node, ctx) => tag("blockquote", withAlign(CSS.blockquote, node), serializeBlocksHtml(node.content, ctx)),
  codeBlock: (node, ctx) => {
    const language = attrString(node, "language");
    const filename = attrString(node, "filename");
    const highlight = attrString(node, "highlightLines");
    const langAttr = language ? ` data-language="${escapeHtml(language)}"` : "";
    const fileAttr = filename ? ` data-filename="${escapeHtml(filename)}"` : "";
    const highlightAttr = highlight ? ` data-highlight="${escapeHtml(highlight)}"` : "";
    const numbersAttr = node.attrs?.lineNumbers === true ? ` data-line-numbers="true"` : "";
    const wrapAttr = node.attrs?.wordWrap === true ? ` data-word-wrap="true"` : "";
    return `<pre style="${CSS.pre}"${langAttr}${fileAttr}${highlightAttr}${numbersAttr}${wrapAttr}>${codeHtml(node, ctx.schema)}</pre>`;
  },
  callout: (node, ctx) => {
    const emoji = escapeHtml(attrString(node, "emoji") ?? "💡");
    // Only the palette's names: the value is written into the style below.
    const stored = attrString(node, "color");
    const color = stored && (CALLOUT_COLORS as readonly string[]).includes(stored) ? stored : "yellow";
    const type = attrString(node, "type");
    const preset = type && type !== "custom";
    const background = escapeHtml(resolvePaletteColor(`var(--blockcn-highlight-${color})`));
    const aside = `display:flex;gap:8px;background:${background};padding:12px 14px;border-radius:6px;margin:0 0 16px`;
    const typeAttr = preset ? ` class="callout-${escapeHtml(type)}" data-type="${escapeHtml(type)}"` : "";
    // `data-callout` and the attributes let HTML import read it back as a callout.
    const attrs = ` data-callout="" emoji="${emoji}" color="${escapeHtml(color)}"${typeAttr}`;
    return `<aside${attrs} style="${withAlign(aside, node)}"><span>${emoji}</span><div data-blockcn-content="">${serializeBlocksHtml(node.content, ctx)}</div></aside>`;
  },
  toggle: (node, ctx) => {
    const open = node.attrs?.open !== false;
    return `<details${open ? " open" : ""} style="margin:0 0 16px">${serializeBlocksHtml(node.content, ctx)}</details>`;
  },
  horizontalRule: () => `<hr style="${CSS.hr}">`,
  unknownBlock: () => `<div data-unknown-block="">Unsupported block</div>`,
  unknownInline: () => `<span data-unknown-inline="">Unsupported block</span>`,
  bulletList: (node, ctx) =>
    tag("ul", CSS.ul, (node.content ?? []).map((item) => serializeListItemHtml(item, ctx)).join("")),
  orderedList: (node, ctx) => {
    const start = attrNumber(node, "start");
    const startAttr = start && start !== 1 ? ` start="${start}"` : "";
    return tag("ol", CSS.ol, (node.content ?? []).map((item) => serializeListItemHtml(item, ctx)).join(""), startAttr);
  },
  taskList: (node, ctx) =>
    tag(
      "ul",
      `${CSS.ul};list-style:none;padding-left:4px`,
      (node.content ?? []).map((item) => serializeListItemHtml(item, ctx)).join(""),
    ),
  taskItem: (node, ctx) => serializeListItemHtml(node, ctx),
  listItem: (node, ctx) => serializeListItemHtml(node, ctx),
  table: (node, ctx) => tag("table", CSS.table, (node.content ?? []).map((row) => serializeBlockHtml(row, ctx)).join("")),
  tableRow: (node, ctx) => `<tr>${(node.content ?? []).map((cell) => serializeBlockHtml(cell, ctx)).join("")}</tr>`,
  tableHeader: (node, ctx) => tag("th", cellBox(CSS.th, node), serializeBlocksHtml(node.content, ctx)),
  tableCell: (node, ctx) => tag("td", cellBox(CSS.td, node), serializeBlocksHtml(node.content, ctx)),
};

function cellBox(style: string, node: JSONContent): string {
  const widths = node.attrs?.colwidth;
  const width = Array.isArray(widths) ? widths.find((value) => typeof value === "number" && value > 0) : undefined;
  let box = typeof width === "number" ? `${style};width:${Math.round(width)}px` : style;
  const background = exportCssColor(node.attrs?.backgroundColor);
  if (background) box += `;background:${escapeHtml(background)}`;
  const color = exportCssColor(node.attrs?.textColor);
  if (color) box += `;color:${escapeHtml(color)}`;
  return box;
}

function serializeBlockHtml(node: JSONContent, ctx: SerializeCtx): string {
  const registered = node.type ? serializerFor<SerializeCtx>(node.type, ctx.registry)?.html : undefined;
  if (registered) return registered(node, ctx);
  const missing =
    Boolean(ctx.schema) && Boolean(node.type) && node.type !== "doc" && !ctx.schema!.nodes[node.type!];
  const core = !missing && node.type ? CORE_HTML[node.type] : undefined;
  if (core) return core(node, ctx);
  // Nodes without a serializer use the schema's renderHTML. Media and drawings
  // register their own so a download can become a video, an embed, or a PNG.
  const fromSchema = nodeHtmlFromSchema(ctx.schema, node);
  if (fromSchema) return fromSchema;
  if (node.content) return serializeBlocksHtml(node.content, ctx);
  return "";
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

/**
 * HTML for a stored document. No DOM and no React, so it can run in Node.
 * Pass add-ons so their `serializers` are used for this render only.
 */
export function renderDocument(
  json: JSONContent,
  options?: { addons?: readonly { serializers?: SerializerMap }[] },
): string {
  return serializeHtmlBody(json, [], undefined, mergeExportRegistries(options?.addons ?? []).serializers);
}

export function serializeHtmlBody(
  doc: JSONContent,
  drawings: string[] = [],
  schema?: Schema,
  registry?: SerializerMap,
): string {
  const safe = sanitizeExportUrls(doc);
  const ctx: SerializeCtx = {
    drawings,
    i: 0,
    schema,
    root: safe,
    registry,
    renderBlocks: (nodes) => serializeBlocksHtml(nodes, ctx),
    takeDrawing: () => takeDrawing(ctx),
  };
  return serializeBlocksHtml(safe.content ?? [safe], ctx);
}

/**
 * Markdown from each node's `renderMarkdown`. A node with no serializer becomes
 * an HTML block from its `renderHTML`, so it is not dropped. Pass the editor
 * whose schema registered those serializers.
 */
/** Plain text for a Markdown line: link syntax, emphasis, and raw HTML stay literal. */
function escapeMarkdownText(text: string): string {
  return text.replace(/[\\`*_[\]()<>#!|~]/g, (char) => `\\${char}`);
}

export function serializeMarkdown(
  doc: JSONContent,
  drawings: string[] = [],
  editor?: Editor | null,
): string {
  if (!editor) return `${nodeText(doc).trim()}\n`;
  const manager = markdownManager(editor);
  const prepared = encodeMarkdownLinks(withDrawingSources(sanitizeExportUrls(doc), drawings));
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
    const aligned = (rendered: string | null | undefined) => {
      const value = rendered ?? "";
      const align = typeof node?.attrs?.textAlign === "string" ? node.attrs.textAlign : "";
      // Only the schema's alignments. Anything else is attacker-controlled text.
      if (!/^(?:end|left|right|center|justify)$/.test(align)) return value;
      return `<div style="text-align:${align}">\n\n${value.trim()}\n\n</div>\n`;
    };
    // A fence longer than any backtick run in the code, so ``` inside doesn't close it.
    if (node?.type === "codeBlock" && editor.schema.nodes.codeBlock) {
      // A fence shows HTML literally, so a block with pending suggestions is written as raw
      // HTML (`<pre><code>` with `<ins>`/`<del>`), which Markdown allows, like inline suggestions.
      if (codeHasSuggestions(node)) {
        // A fence would show the suggestion tags as text. The attributes are the ones
        // import reads back: language, filename, and highlighted lines.
        const language = typeof node.attrs?.language === "string" ? node.attrs.language.replace(/[^\w+#.-]/g, "") : "";
        const filename = typeof node.attrs?.filename === "string" ? node.attrs.filename.replace(/[\r\n]/g, "") : "";
        const highlight = typeof node.attrs?.highlightLines === "string" ? node.attrs.highlightLines.replace(/[^0-9,\- ]/g, "") : "";
        const langClass = language ? ` class="language-${language}"` : "";
        const langAttr = language ? ` data-language="${escapeHtml(language)}"` : "";
        const fileAttr = filename ? ` data-filename="${escapeHtml(filename)}"` : "";
        const highlightAttr = highlight.trim() ? ` data-highlight="${escapeHtml(highlight.replace(/\s+/g, ""))}"` : "";
        return aligned(`<pre${langAttr}${fileAttr}${highlightAttr}><code${langClass}>${codeHtml(node, editor.schema, true)}</code></pre>\n`);
      }
      const code = nodeText(node);
      const fence = "`".repeat(Math.max(3, longestBacktickRun(code) + 1));
      const language = typeof node.attrs?.language === "string" ? node.attrs.language : "";
      const filename = typeof node.attrs?.filename === "string" ? node.attrs.filename : null;
      const highlight = typeof node.attrs?.highlightLines === "string" ? node.attrs.highlightLines : null;
      return aligned(`${fence}${codeFenceInfo(language, filename, highlight)}\n${code}\n${fence}`);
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
      return aligned(out);
    }
    if (node?.type === "tocBlock") {
      const items = collectOutline(editor.schema.nodeFromJSON(prepared), tocLevels(editor));
      return aligned(items.map((item) => `${"  ".repeat(item.depth)}- ${escapeMarkdownText(item.text)}`).join("\n"));
    }
    if (node?.type && node.type !== "text" && !handlerFor(node.type)) {
      const html = nodeHtmlFromSchema(editor.schema, node);
      if (html) return aligned(html);
      return aligned(nodeText(node));
    }
    return aligned(original.call(manager, node, parentNode, index, level, meta));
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
  lang?: string,
  registry?: SerializerMap,
): string {
  const language = lang || (typeof document !== "undefined" ? document.documentElement.lang : "") || "en";
  const body = serializeHtmlBody(doc, drawings, schema, registry);
  return `<!DOCTYPE html>
<html lang="${escapeHtml(language)}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${PRINT_DOCUMENT_CSS}</style>
</head>
<body style="${CSS.body}">
${body}
</body>
</html>
`;
}
