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

function numberingLevels(kind: "bullet" | "decimal") {
  return Array.from({ length: 6 }, (_, level) => ({
    level,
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

function hexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const hex = value.trim().replace(/^#/, "");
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
    else if (mark.type === "highlight") options.shading = { type: ShadingType.CLEAR, fill: "FDE68A" };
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
    if (!node.text) continue;
    const href = linkHref(node);
    const run = runFor(node, extra);
    parts.push(href ? new ExternalHyperlink({ link: href, children: [run] }) : run);
  }
  return parts;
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

function dataImage(src: string): { type: ImageKind; data: string } | null {
  const match = /^data:image\/(png|jpeg|jpg|gif|bmp)[;,]/i.exec(src);
  if (!match?.[1]) return null;
  const kind = match[1].toLowerCase();
  const type: ImageKind = kind === "jpeg" || kind === "jpg" ? "jpg" : (kind as ImageKind);
  return { type, data: src };
}

function sniff(bytes: Uint8Array): ImageKind | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return "gif";
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return "bmp";
  return null;
}

async function loadImage(src: string): Promise<{ type: ImageKind; data: string | Uint8Array } | null> {
  const embedded = dataImage(src);
  if (embedded) return embedded;
  if (!/^https?:/i.test(src) || typeof fetch !== "function") return null;
  try {
    const response = await fetch(src);
    if (!response.ok) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    const type = sniff(bytes);
    return type ? { type, data: bytes } : null;
  } catch {
    return null;
  }
}

async function imageParagraph(node: JSONContent, walk: Walk): Promise<Paragraph> {
  const src = safeUrl(attrString(node, "src") ?? attrString(node, "exportSrc"));
  const alt = attrString(node, "alt") ?? attrString(node, "title") ?? "";
  const loaded = src ? await loadImage(src) : null;
  if (!loaded) {
    return new Paragraph({ bidirectional: walk.rtl || undefined, children: [new TextRun(alt || "Image")] });
  }
  const width = Math.max(1, Math.round(attrNumber(node, "width") ?? 480));
  const height = Math.max(1, Math.round(attrNumber(node, "height") ?? 320));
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

async function listItem(node: JSONContent, level: number, walk: Walk, reference: string): Promise<Block[]> {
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
          numbering: { reference, level: depth },
        }),
      );
      continue;
    }
    out.push(...(await blockOf(child, nested ? depth + 1 : depth, walk)));
  }
  if (!numbered) {
    out.unshift(new Paragraph({ bidirectional: walk.rtl || undefined, numbering: { reference, level: depth } }));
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
    const emoji = attrString(node, "emoji") ?? "💡";
    const fill = CALLOUT_FILL[attrString(node, "color") ?? "yellow"] ?? "FEF3C7";
    return [
      new Paragraph({
        bidirectional: walk.rtl || undefined,
        shading: { type: ShadingType.CLEAR, fill },
        children: [new TextRun({ text: emoji })],
      }),
      ...(await blocksOf(node.content, level, walk)),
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
    const items: Block[] = [];
    for (const item of node.content ?? []) {
      items.push(...(item.type === "listItem" ? await listItem(item, level, walk, NUMBERS) : await blockOf(item, level, walk)));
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

async function tableOf(node: JSONContent, walk: Walk): Promise<Table | Paragraph> {
  const rows: TableRow[] = [];
  for (const row of node.content ?? []) {
    if (row.type !== "tableRow") continue;
    const cells: TableCell[] = [];
    for (const cell of row.content ?? []) {
      const children = await blocksOf(cell.content, 0, walk);
      cells.push(
        new TableCell({
          shading: cell.type === "tableHeader" ? { type: ShadingType.CLEAR, fill: "F1F5F9" } : undefined,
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
  const walk: Walk = { serializers: options.serializers, rtl: options.rtl ?? false, root: doc };
  const children = await blocksOf(doc.type === "doc" ? doc.content : [doc], 0, walk);
  const file = new Document({
    title: documentTitle(doc),
    numbering: {
      config: [
        { reference: BULLETS, levels: numberingLevels("bullet") },
        { reference: NUMBERS, levels: numberingLevels("decimal") },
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
