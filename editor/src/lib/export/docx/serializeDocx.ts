import type { JSONContent } from "@tiptap/core";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  FootnoteReferenceRun,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Math as OmmlMath,
  MathRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type IParagraphOptions,
} from "docx";
import { resolvePaletteColor } from "../../colorPalette";
import { safeUrl } from "../../mediaUrl";
import { attrNumber, attrString } from "../html";
import type { SerializerMap } from "../registry";
import { documentTitle, nodeText } from "../serialize";

/**
 * Math is one OMML run of the LaTeX source (`m:oMath` / `m:r`). Turning LaTeX
 * into fractions and radicals needs a converter, and a PNG needs KaTeX plus a
 * canvas, which would land in this chunk. Columns are written in document
 * order: Word's section columns are a page property, not a block.
 */

type Block = Paragraph | Table;
type ImageKind = "png" | "jpg" | "gif" | "bmp";

type Walk = {
  serializers?: SerializerMap;
  rtl: boolean;
  root: JSONContent;
  /** Ordered lists so far: each is its own numbering instance, so a new list counts from its start again. */
  lists: number;
  /** `start` values other than 1, each registered as its own numbering definition. */
  numberStarts: Set<number>;
};

const BULLETS = "blockcn-bullets";
const NUMBERS = "blockcn-numbers";
const HEADINGS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
] as const;
const CALLOUT_FILL: Record<string, string> = {
  yellow: "FEF3C7",
  blue: "E0F2FE",
  green: "DCFCE7",
  red: "FEE2E2",
  gray: "F1F5F9",
  grey: "F1F5F9",
};

/** The numbering definition for an ordered list that counts from `start`. */
function numbersReference(start: number): string {
  return start === 1 ? NUMBERS : `${NUMBERS}-from-${start}`;
}

function numberingLevels(kind: "bullet" | "decimal", start = 1) {
  return Array.from({ length: 6 }, (_, level) => ({
    level,
    start,
    format: kind === "bullet" ? LevelFormat.BULLET : LevelFormat.DECIMAL,
    text: kind === "bullet" ? (["•", "◦", "▪"] as const)[level % 3] : `%${level + 1}.`,
    alignment: AlignmentType.START,
    style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
  }));
}

function alignOf(node: JSONContent) {
  const align = attrString(node, "textAlign") ?? attrString(node, "align");
  if (align === "center") return AlignmentType.CENTER;
  if (align === "end" || align === "right") return AlignmentType.END;
  if (align === "justify") return AlignmentType.BOTH;
  if (align === "start" || align === "left") return AlignmentType.START;
  return undefined;
}

/** Six-digit hex for Word. Palette tokens (`var(--blockcn-text-red)`) resolve to their light colour first. */
function hexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const hex = resolvePaletteColor(value.trim()).replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(hex)) return hex.replace(/./g, (digit) => digit + digit);
  return /^[0-9a-fA-F]{6}$/.test(hex) ? hex : null;
}

function linkHref(node: JSONContent): string | null {
  const mark = node.marks?.find((item) => item.type === "link");
  return mark ? safeUrl(mark.attrs?.href) : null;
}

function runFor(node: JSONContent, extra?: { bold?: boolean; italics?: boolean }): TextRun {
  const options: {
    text: string;
    bold?: boolean;
    italics?: boolean;
    strike?: boolean;
    underline?: Record<string, never>;
    font?: string;
    subScript?: boolean;
    superScript?: boolean;
    color?: string;
    shading?: { type: (typeof ShadingType)["CLEAR"]; fill: string };
    style?: string;
  } = { text: node.text ?? "" };
  if (extra?.bold) options.bold = true;
  if (extra?.italics) options.italics = true;
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") options.bold = true;
    else if (mark.type === "italic") options.italics = true;
    else if (mark.type === "strike") options.strike = true;
    else if (mark.type === "underline") options.underline = {};
    else if (mark.type === "code") options.font = "Courier New";
    else if (mark.type === "subscript") options.subScript = true;
    else if (mark.type === "superscript") options.superScript = true;
    else if (mark.type === "highlight") {
      options.shading = { type: ShadingType.CLEAR, fill: hexColor(mark.attrs?.color) ?? "FDE68A" };
    }
    else if (mark.type === "textStyle") {
      const color = hexColor(mark.attrs?.color);
      if (color) options.color = color;
      if (typeof mark.attrs?.fontFamily === "string" && mark.attrs.fontFamily) options.font = mark.attrs.fontFamily;
    }
  }
  if (linkHref(node)) options.style = "Hyperlink";
  return new TextRun(options);
}

function findNode(root: JSONContent | undefined, type: string, id: string): JSONContent | undefined {
  if (!root) return undefined;
  if (root.type === type && String(root.attrs?.id ?? "") === id) return root;
  for (const child of root.content ?? []) {
    const found = findNode(child, type, id);
    if (found) return found;
  }
  return undefined;
}

function noteParagraphs(note: JSONContent | undefined): Paragraph[] {
  const blocks = (note?.content ?? []).flatMap((block) => {
    const text = nodeText(block).replace(/\s+/g, " ").trim();
    return text ? [new Paragraph(text)] : [];
  });
  return blocks.length ? blocks : [new Paragraph(" ")];
}

function inline(
  nodes: JSONContent[] | undefined,
  extra?: { bold?: boolean; italics?: boolean },
  root?: JSONContent,
) {
  const parts: (TextRun | ExternalHyperlink | OmmlMath | ImageRun | FootnoteReferenceRun)[] = [];
  for (const node of nodes ?? []) {
    if (node.type === "hardBreak") {
      parts.push(new TextRun({ break: 1 }));
      continue;
    }
    if (node.type === "footnoteReference") {
      const note = findNode(root, "footnote", attrString(node, "id") ?? "");
      parts.push(new FootnoteReferenceRun({ children: noteParagraphs(note) }));
      continue;
    }
    if (node.type === "inlineMath") {
      const latex = attrString(node, "latex");
      if (latex) parts.push(new OmmlMath({ children: [new MathRun(latex)] }));
      continue;
    }
    if (node.type === "mention") {
      const label = attrString(node, "label") ?? attrString(node, "id");
      if (label) parts.push(new TextRun({ text: `@${label}`, bold: extra?.bold }));
      continue;
    }
    if (!node.text) {
      // Other inline atoms (a page mention, an emoji) carry their text in attributes.
      const label = atomLabel(node);
      if (label) parts.push(new TextRun({ text: label, bold: extra?.bold, italics: extra?.italics }));
      continue;
    }
    const href = linkHref(node);
    const run = runFor(node, extra);
    parts.push(href ? new ExternalHyperlink({ link: href, children: [run] }) : run);
  }
  return parts;
}

/** An emoji or short text icon; a URL icon (a picture) is left out of text. */
function textIcon(node: JSONContent): string {
  const icon = (attrString(node, "icon") ?? attrString(node, "emoji") ?? "").trim();
  return icon && icon.length <= 8 && !/^(https?:|data:|\/)/i.test(icon) ? `${icon} ` : "";
}

function atomLabel(node: JSONContent): string {
  const label = attrString(node, "title") ?? attrString(node, "label") ?? attrString(node, "name") ?? attrString(node, "emoji");
  if (!label) return "";
  return node.type === "emoji" ? label : `${textIcon(node)}${label}`;
}

function paragraph(node: JSONContent | undefined, children: ReturnType<typeof inline>, extra?: IParagraphOptions): Paragraph {
  return new Paragraph({
    bidirectional: extra?.bidirectional,
    alignment: node ? alignOf(node) : undefined,
    ...extra,
    children,
  });
}

function codeBlock(node: JSONContent, walk: Walk): Paragraph[] {
  const lines = nodeText(node).split("\n");
  const body = lines.length ? lines : [""];
  return body.map(
    (line) =>
      new Paragraph({
        bidirectional: walk.rtl || undefined,
        shading: { type: ShadingType.CLEAR, fill: "F1F5F9" },
        children: [new TextRun({ text: line.length ? line : " ", font: "Courier New" })],
      }),
  );
}

function sniff(bytes: Uint8Array): ImageKind | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return "gif";
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return "bmp";
  return null;
}

type LoadedImage = { type: ImageKind; data: Uint8Array; width: number | null; height: number | null };

function dataUrlBytes(src: string): Uint8Array | null {
  const comma = src.indexOf(",");
  if (comma < 0) return null;
  const meta = src.slice(0, comma);
  const body = src.slice(comma + 1);
  try {
    if (/;base64$/i.test(meta)) {
      const binary = atob(body);
      return Uint8Array.from(binary, (char) => char.charCodeAt(0));
    }
    return new TextEncoder().encode(decodeURIComponent(body));
  } catch {
    return null;
  }
}

/** Pixel size from the file header (PNG, GIF, BMP, JPEG), so a picture keeps its shape. */
function imageSize(bytes: Uint8Array, type: ImageKind): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    if (type === "png" && bytes.length >= 24) return { width: view.getUint32(16), height: view.getUint32(20) };
    if (type === "gif" && bytes.length >= 10) return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
    if (type === "bmp" && bytes.length >= 26) return { width: view.getInt32(18, true), height: Math.abs(view.getInt32(22, true)) };
    if (type === "jpg") {
      let offset = 2;
      while (offset + 9 < bytes.length) {
        if (bytes[offset] !== 0xff) return null;
        const marker = bytes[offset + 1]!;
        const length = view.getUint16(offset + 2);
        // SOF0–SOF15, except DHT (C4), JPG (C8), and DAC (CC).
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return { width: view.getUint16(offset + 7), height: view.getUint16(offset + 5) };
        }
        offset += 2 + length;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/** WebP, SVG, AVIF, and other formats Word cannot hold, redrawn as PNG. Browser only. */
async function toPng(blob: Blob): Promise<Uint8Array | null> {
  if (typeof document === "undefined" || typeof createImageBitmap !== "function") return null;
  try {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
    bitmap.close?.();
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    return png ? new Uint8Array(await png.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

function withSize(type: ImageKind, data: Uint8Array): LoadedImage {
  const size = imageSize(data, type);
  return { type, data, width: size?.width ?? null, height: size?.height ?? null };
}

async function loadImage(src: string): Promise<LoadedImage | null> {
  if (/^data:/i.test(src)) {
    const bytes = dataUrlBytes(src);
    if (!bytes) return null;
    const type = sniff(bytes);
    if (type) return withSize(type, bytes);
    const png = await toPng(new Blob([bytes.slice()], { type: /^data:([^;,]+)/i.exec(src)?.[1] ?? "" }));
    return png ? withSize("png", png) : null;
  }
  if (typeof fetch !== "function") return null;
  // A relative source (`/cover.webp`) is relative to the page that is exporting.
  let url = src;
  if (!/^(https?:|blob:)/i.test(src)) {
    if (typeof location === "undefined") return null;
    try {
      url = new URL(src, location.href).href;
    } catch {
      return null;
    }
  }
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const type = sniff(bytes);
    if (type) return withSize(type, bytes);
    const png = await toPng(blob);
    return png ? withSize("png", png) : null;
  } catch {
    return null;
  }
}

/** The widest a picture is placed, in pixels at 96 dpi: about the text width of a Letter or A4 page. */
const MAX_IMAGE_WIDTH = 600;

async function imageParagraph(node: JSONContent, walk: Walk): Promise<Paragraph> {
  const src = safeUrl(attrString(node, "src") ?? attrString(node, "exportSrc"));
  const alt = attrString(node, "alt") ?? attrString(node, "title") ?? "";
  const loaded = src ? await loadImage(src) : null;
  if (!loaded) {
    return new Paragraph({ bidirectional: walk.rtl || undefined, children: [new TextRun(alt || "Image")] });
  }
  // The block's width if it has one, else the picture's own; the height follows the picture's shape.
  const natural = loaded.width && loaded.height ? { width: loaded.width, height: loaded.height } : null;
  const stored = attrNumber(node, "width");
  const width = Math.max(1, Math.round(Math.min(MAX_IMAGE_WIDTH, stored ?? natural?.width ?? 480)));
  const storedHeight = attrNumber(node, "height");
  const height = Math.max(
    1,
    Math.round(natural ? (width * natural.height) / natural.width : (storedHeight ?? (width * 2) / 3)),
  );
  return new Paragraph({
    bidirectional: walk.rtl || undefined,
    children: [
      new ImageRun({
        type: loaded.type,
        data: loaded.data,
        transformation: { width, height },
        altText: alt ? { description: alt, title: alt } : undefined,
      }),
    ],
  });
}

function quoteBorder(): IParagraphOptions["border"] {
  return { left: { style: BorderStyle.SINGLE, size: 12, color: "94A3B8", space: 8 } };
}

async function blocksOf(nodes: JSONContent[] | undefined, level: number, walk: Walk): Promise<Block[]> {
  const out: Block[] = [];
  for (const node of nodes ?? []) out.push(...(await blockOf(node, level, walk)));
  return out;
}

async function listItem(node: JSONContent, level: number, walk: Walk, reference: string, instance?: number): Promise<Block[]> {
  const depth = Math.min(level, 5);
  const out: Block[] = [];
  let numbered = false;
  for (const child of node.content ?? []) {
    const nested = child.type === "bulletList" || child.type === "orderedList" || child.type === "taskList";
    if (!numbered && child.type === "paragraph") {
      numbered = true;
      out.push(
        paragraph(child, inline(child.content, undefined, walk.root), {
          bidirectional: walk.rtl || undefined,
          numbering: { reference, level: depth, instance },
        }),
      );
      continue;
    }
    out.push(...(await blockOf(child, nested ? depth + 1 : depth, walk)));
  }
  if (!numbered) {
    out.unshift(new Paragraph({ bidirectional: walk.rtl || undefined, numbering: { reference, level: depth, instance } }));
  }
  return out;
}

async function taskItem(node: JSONContent, level: number, walk: Walk): Promise<Block[]> {
  const box = node.attrs?.checked === true ? "☑ " : "☐ ";
  const out: Block[] = [];
  let marked = false;
  for (const child of node.content ?? []) {
    if (!marked && child.type === "paragraph") {
      marked = true;
      out.push(
        paragraph(child, [new TextRun(box), ...inline(child.content, undefined, walk.root)], {
          bidirectional: walk.rtl || undefined,
          indent: { start: 720 * (Math.min(level, 5) + 1) },
        }),
      );
      continue;
    }
    out.push(...(await blockOf(child, level, walk)));
  }
  return out;
}

async function blockOf(node: JSONContent, level: number, walk: Walk): Promise<Block[]> {
  const custom = node.type ? walk.serializers?.[node.type]?.docx : undefined;
  if (custom && node.type) {
    const rendered = await custom(node, {
      level,
      renderBlocks: (nodes) => blocksOf(nodes, level, walk),
      renderInline: (nodes) => inline(nodes, undefined, walk.root),
    });
    return rendered as Block[];
  }
  if (node.type === "heading") {
    const index = Math.min(6, Math.max(1, attrNumber(node, "level") ?? 1)) - 1;
    return [
      paragraph(node, inline(node.content, undefined, walk.root), {
        heading: HEADINGS[index],
        bidirectional: walk.rtl || undefined,
      }),
    ];
  }
  if (node.type === "paragraph") {
    return [paragraph(node, inline(node.content, undefined, walk.root), { bidirectional: walk.rtl || undefined })];
  }
  if (node.type === "blockquote") {
    const inner: Block[] = [];
    for (const child of node.content ?? []) {
      if (child.type === "paragraph") {
        inner.push(
          paragraph(child, inline(child.content, { italics: true }, walk.root), {
            bidirectional: walk.rtl || undefined,
            border: quoteBorder(),
            indent: { start: 200 },
          }),
        );
      } else inner.push(...(await blockOf(child, level, walk)));
    }
    return inner;
  }
  if (node.type === "codeBlock") return codeBlock(node, walk);
  if (node.type === "horizontalRule") {
    return [
      new Paragraph({
        bidirectional: walk.rtl || undefined,
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "94A3B8", space: 1 } },
      }),
    ];
  }
  if (node.type === "callout") {
    // One shaded box, the emoji at the start of the first line.
    const emoji = attrString(node, "emoji") ?? "💡";
    const fill = CALLOUT_FILL[attrString(node, "color") ?? "yellow"] ?? "FEF3C7";
    const [first, ...rest] = node.content ?? [];
    const head =
      first?.type === "paragraph"
        ? [paragraph(first, [new TextRun(`${emoji} `), ...inline(first.content, undefined, walk.root)], { bidirectional: walk.rtl || undefined })]
        : [new Paragraph({ bidirectional: walk.rtl || undefined, children: [new TextRun(emoji)] }), ...(first ? await blockOf(first, level, walk) : [])];
    const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
    return [
      new Table({
        width: { size: 5000, type: WidthType.PERCENTAGE },
        borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                shading: { type: ShadingType.CLEAR, fill },
                margins: { top: 120, bottom: 120, left: 160, right: 160 },
                children: [...head, ...(await blocksOf(rest, level, walk))],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({}),
    ];
  }
  if (node.type === "toggle") {
    const [summary, ...rest] = node.content ?? [];
    const head =
      summary?.type === "paragraph"
        ? [paragraph(summary, inline(summary.content, { bold: true }, walk.root), { bidirectional: walk.rtl || undefined })]
        : summary
          ? await blockOf(summary, level, walk)
          : [];
    return [...head, ...(await blocksOf(rest, level, walk))];
  }
  if (node.type === "bulletList") {
    const items: Block[] = [];
    for (const item of node.content ?? []) {
      items.push(...(item.type === "listItem" ? await listItem(item, level, walk, BULLETS) : await blockOf(item, level, walk)));
    }
    return items;
  }
  if (node.type === "orderedList") {
    const start = Math.max(1, Math.floor(attrNumber(node, "start") ?? 1));
    if (start !== 1) walk.numberStarts.add(start);
    walk.lists += 1;
    const instance = walk.lists;
    const items: Block[] = [];
    for (const item of node.content ?? []) {
      items.push(
        ...(item.type === "listItem"
          ? await listItem(item, level, walk, numbersReference(start), instance)
          : await blockOf(item, level, walk)),
      );
    }
    return items;
  }
  if (node.type === "taskList") {
    const items: Block[] = [];
    for (const item of node.content ?? []) {
      items.push(...(item.type === "taskItem" ? await taskItem(item, level, walk) : await blockOf(item, level, walk)));
    }
    return items;
  }
  if (node.type === "table") return [await tableOf(node, walk)];
  if (node.type === "image" || node.type === "excalidrawBlock") return [await imageParagraph(node, walk)];
  if (node.type === "gallery") {
    const images = Array.isArray(node.attrs?.images) ? node.attrs.images : [];
    const out: Block[] = [];
    for (const entry of images) {
      if (!entry || typeof entry !== "object" || typeof entry.src !== "string") continue;
      out.push(await imageParagraph({ type: "image", attrs: { src: entry.src, alt: typeof entry.alt === "string" ? entry.alt : "" } }, walk));
    }
    return out;
  }
  const linked = linkBlock(node, walk);
  if (linked) return [linked];
  if (node.type === "blockMath") {
    const latex = attrString(node, "latex") ?? "";
    return [
      new Paragraph({
        bidirectional: walk.rtl || undefined,
        children: [new OmmlMath({ children: [new MathRun(latex || " ")] })],
      }),
    ];
  }
  if (node.type === "footnote" || node.type === "footnoteReference") return [];
  if (node.type === "unknownBlock" || node.type === "unknownInline") {
    return [new Paragraph({ children: [new TextRun("Unsupported block")] })];
  }
  if (node.content?.length) return blocksOf(node.content, level, walk);
  const text = nodeText(node).trim();
  return text ? [new Paragraph({ bidirectional: walk.rtl || undefined, children: [new TextRun(text)] })] : [];
}

/** "2.0 KB", as the file block shows it. Kept here: export-menu does not ship the media add-on. */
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

/** Kind words for blocks Word cannot play: written as a link with the file's name or address. */
const LINK_BLOCKS: Record<string, string> = {
  videoBlock: "Video",
  audioBlock: "Audio",
  fileBlock: "File",
  linkBlock: "Link",
  embedFrame: "Embed",
  bookmark: "Link",
  pageLink: "Page",
};

/** A video, audio clip, file, bookmark, embed, or page link as a hyperlink paragraph. */
function linkBlock(node: JSONContent, walk: Walk): Paragraph | null {
  if (!node.type || !(node.type in LINK_BLOCKS)) return null;
  const raw = attrString(node, "src") ?? attrString(node, "url") ?? attrString(node, "href");
  const href = raw && /^(https?:|mailto:)/i.test(raw) ? safeUrl(raw) : null;
  const name = attrString(node, "name") ?? attrString(node, "title");
  const size = attrNumber(node, "size");
  const label = `${textIcon(node)}${name ?? (href ? raw : LINK_BLOCKS[node.type])}${size ? ` (${formatFileSize(size)})` : ""}`;
  if (!label.trim()) return null;
  const run = new TextRun({ text: label, style: href ? "Hyperlink" : undefined });
  return new Paragraph({
    bidirectional: walk.rtl || undefined,
    children: [href ? new ExternalHyperlink({ link: href, children: [run] }) : run],
  });
}

async function tableOf(node: JSONContent, walk: Walk): Promise<Table | Paragraph> {
  const rows: TableRow[] = [];
  for (const row of node.content ?? []) {
    if (row.type !== "tableRow") continue;
    const cells: TableCell[] = [];
    for (const cell of row.content ?? []) {
      const children = await blocksOf(cell.content, 0, walk);
      const background = hexColor(cell.attrs?.backgroundColor) ?? (cell.type === "tableHeader" ? "F1F5F9" : null);
      cells.push(
        new TableCell({
          shading: background ? { type: ShadingType.CLEAR, fill: background } : undefined,
          children: children.length ? children : [new Paragraph({})],
        }),
      );
    }
    if (cells.length) rows.push(new TableRow({ children: cells }));
  }
  if (!rows.length) return new Paragraph({ children: [new TextRun("")] });
  return new Table({ width: { size: 5000, type: WidthType.PERCENTAGE }, rows });
}

export async function serializeDocx(
  doc: JSONContent,
  options: { serializers?: SerializerMap; rtl?: boolean } = {},
): Promise<Uint8Array> {
  const walk: Walk = { serializers: options.serializers, rtl: options.rtl ?? false, root: doc, lists: 0, numberStarts: new Set() };
  const children = await blocksOf(doc.type === "doc" ? doc.content : [doc], 0, walk);
  const file = new Document({
    title: documentTitle(doc),
    numbering: {
      config: [
        { reference: BULLETS, levels: numberingLevels("bullet") },
        { reference: NUMBERS, levels: numberingLevels("decimal") },
        ...[...walk.numberStarts].map((start) => ({ reference: numbersReference(start), levels: numberingLevels("decimal", start) })),
      ],
    },
    sections: [{ children: children.length ? children : [new Paragraph({})] }],
  });
  // Packer.toBuffer needs Node's buffer. The browser download uses a Blob.
  if (typeof process !== "undefined" && process.versions?.node) {
    return new Uint8Array(await Packer.toBuffer(file));
  }
  const blob = await Packer.toBlob(file);
  return new Uint8Array(await blob.arrayBuffer());
}
