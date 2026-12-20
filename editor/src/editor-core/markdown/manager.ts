import { getSchema, type Extensions, type JSONContent } from "@tiptap/core";
import type { Schema } from "@tiptap/pm/model";
import { fitToSchema } from "./fitToSchema";
import type { MarkdownManager } from "@tiptap/markdown";

let create: ((extensions: Extensions) => MarkdownManager) | null = null;
let pending: Promise<void> | null = null;

/** Loads `marked` the first time Markdown is parsed or serialized. */
export function loadMarkdownManager(): Promise<void> {
  pending ??= import("@tiptap/markdown").then((mod) => {
    create = (extensions) => new mod.MarkdownManager({ extensions });
  });
  return pending;
}

export function markdownManagerFor(extensions: Extensions): MarkdownManager | null {
  return create?.(extensions) ?? null;
}

const schemas = new WeakMap<Extensions, Schema>();

/** The schema for an editor's extension list, built once per list. */
function schemaFor(extensions: Extensions): Schema {
  let schema = schemas.get(extensions);
  if (!schema) {
    schema = getSchema(extensions);
    schemas.set(extensions, schema);
  }
  return schema;
}

/**
 * Markdown → a `doc` that fits the schema (`fitToSchema`): an image inside a
 * line of text, a heading opening a list item, or an empty file would
 * otherwise make `setContent` throw "Invalid JSON content".
 *
 * Pass the editor's `schema`. Rebuilding it from `editor.extensionManager.extensions`, which holds
 * both the kits and the extensions they expand into, makes Tiptap warn about duplicate names.
 */
export function parseMarkdown(extensions: Extensions, markdown: string, schema?: Schema): JSONContent | null {
  const manager = create?.(extensions);
  if (!manager) return null;
  const has = (name: string) => extensions.some((extension) => extension.name === name);
  const doc = { type: "doc", content: parseBlocks(manager, markdown, { toggle: has("toggle"), columns: has("columns") }) };
  return fitToSchema(doc, schema ?? schemaFor(extensions));
}

interface Containers {
  toggle: boolean;
  columns: boolean;
}

/**
 * HTML containers whose body is Markdown: `<details>` (a toggle, written with
 * its title in `<summary>`), `<table data-columns>` (columns, each
 * `<td data-column>`), and `<div style="text-align:…">` (aligned blocks). CommonMark ends an HTML block at the first blank line,
 * so a plain parse would close the container before its body. They are cut
 * out first and their bodies parsed on their own.
 */
const CONTAINERS = [
  { kind: "details" as const, open: /^\s*<details(?:\s[^>]*)?>/i, openTag: /<details(?:\s[^>]*)?>/gi, closeTag: /<\/details\s*>/gi },
  { kind: "columns" as const, open: /^\s*<table\s[^>]*data-columns[^>]*>/i, openTag: /<table(?:\s[^>]*)?>/gi, closeTag: /<\/table\s*>/gi },
  // Aligned blocks, written as `<div style="text-align:center">`.
  { kind: "align" as const, open: /^\s*<div\s[^>]*text-align\s*:\s*[a-z]+[^>]*>/i, openTag: /<div(?:\s[^>]*)?>/gi, closeTag: /<\/div\s*>/gi },
];

const FENCE = /^\s{0,3}(`{3,}|~{3,})/;

interface Region {
  kind: "details" | "columns" | "align";
  /** The opening tag, for its attributes. */
  tag: string;
  inner: string;
  before: string;
  after: string;
}

/** The first container outside fenced code, with the Markdown around it. */
function findRegion(markdown: string): Region | null {
  const lines = markdown.split("\n");
  let fence: string | null = null;
  for (let start = 0; start < lines.length; start += 1) {
    const line = lines[start]!;
    const fenceMatch = FENCE.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1]!;
      if (fence == null) fence = marker[0]!.repeat(marker.length);
      else if (marker.startsWith(fence)) fence = null;
      continue;
    }
    if (fence != null) continue;
    const container = CONTAINERS.find((entry) => entry.open.test(line));
    if (!container) continue;
    // Find the matching close, counting nested opens of the same tag (outside fences).
    let depth = 0;
    let innerFence: string | null = null;
    for (let end = start; end < lines.length; end += 1) {
      const current = lines[end]!;
      const innerMatch = end > start ? FENCE.exec(current) : null;
      if (innerMatch) {
        const marker = innerMatch[1]!;
        if (innerFence == null) innerFence = marker[0]!.repeat(marker.length);
        else if (marker.startsWith(innerFence)) innerFence = null;
        continue;
      }
      if (innerFence != null) continue;
      const tokens = [...current.matchAll(new RegExp(`${container.openTag.source}|${container.closeTag.source}`, "gi"))];
      for (const token of tokens) {
        depth += token[0].startsWith("</") ? -1 : 1;
        if (depth !== 0) continue;
        const block = [...lines.slice(start, end), current.slice(0, token.index! + token[0].length)].join("\n");
        const tag = new RegExp(container.openTag.source, "i").exec(block)![0];
        const innerStart = block.indexOf(tag) + tag.length;
        const inner = block.slice(innerStart, block.length - token[0].length);
        return {
          kind: container.kind,
          tag,
          inner,
          before: lines.slice(0, start).join("\n"),
          after: [current.slice(token.index! + token[0].length), ...lines.slice(end + 1)].join("\n"),
        };
      }
    }
    // Never closed: leave it to the Markdown parser.
    return null;
  }
  return null;
}

function parsePlain(manager: MarkdownManager, markdown: string): JSONContent[] {
  // Only blank lines at the edges: the parser keeps them as empty paragraphs. Indentation stays.
  const trimmed = markdown.replace(/^(?:[ \t]*\n)+/, "").replace(/(?:\n[ \t]*)+$/, "");
  if (!trimmed.trim()) return [];
  return manager.parse(trimmed).content ?? [];
}

function emptyParagraph(): JSONContent {
  return { type: "paragraph" };
}

function parseBlocks(manager: MarkdownManager, markdown: string, containers: Containers): JSONContent[] {
  const region = findRegion(markdown);
  if (!region) return parsePlain(manager, markdown);
  const middle =
    region.kind === "details"
      ? toggleFrom(manager, region, containers)
      : region.kind === "columns"
        ? columnsFrom(manager, region, containers)
        : alignedFrom(manager, region, containers);
  return [...parsePlain(manager, region.before), ...middle, ...parseBlocks(manager, region.after, containers)];
}

function toggleFrom(manager: MarkdownManager, region: Region, containers: Containers): JSONContent[] {
  const summary = /^\s*<summary(\s[^>]*)?>([\s\S]*?)<\/summary\s*>/i.exec(region.inner);
  const title = summary ? parsePlain(manager, summary[2]!.trim())[0] : undefined;
  const level = Number(/\sdata-heading\s*=\s*"?([1-6])/i.exec(summary?.[1] ?? "")?.[1]);
  const titleBlock: JSONContent = level
    ? { type: "heading", attrs: { level }, content: title?.content }
    : title && title.type === "paragraph"
      ? title
      : { type: "paragraph", content: title?.content };
  const body = parseBlocks(manager, summary ? region.inner.slice(summary[0].length) : region.inner, containers);
  const content = [summary ? titleBlock : emptyParagraph(), ...body];
  if (!containers.toggle) return content;
  return [{ type: "toggle", attrs: { open: /\sopen(?:[\s=>]|$)/i.test(region.tag) }, content }];
}

function columnsFrom(manager: MarkdownManager, region: Region, containers: Containers): JSONContent[] {
  const cells = [...region.inner.matchAll(/<td(\s[^>]*)?>([\s\S]*?)<\/td\s*>/gi)];
  const columns = cells.map((cell) => {
    const width = /data-width\s*=\s*["']?(\d+(?:\.\d+)?)/i.exec(cell[1] ?? "");
    const blocks = parseBlocks(manager, cell[2] ?? "", containers);
    return {
      type: "column",
      attrs: width ? { width: Number(width[1]) } : {},
      content: blocks.length ? blocks : [emptyParagraph()],
    };
  });
  if (!containers.columns || columns.length < 2) return columns.flatMap((column) => column.content);
  return [{ type: "columns", content: columns }];
}

const ALIGNABLE = new Set(["paragraph", "heading", "blockquote", "callout", "listItem", "taskItem"]);

function alignedFrom(manager: MarkdownManager, region: Region, containers: Containers): JSONContent[] {
  const align = /text-align\s*:\s*([a-z]+)/i.exec(region.tag)?.[1]?.toLowerCase();
  const blocks = parseBlocks(manager, region.inner, containers);
  if (!align || !["left", "center", "right", "justify", "start", "end"].includes(align)) return blocks;
  return blocks.map((block) =>
    block.type && ALIGNABLE.has(block.type) ? { ...block, attrs: { ...block.attrs, textAlign: align } } : block,
  );
}
