import type { Mark, Node as PMNode } from "@tiptap/pm/model";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { decodeBlockSuggestion, type BlockSuggestion } from "./suggestionTypes";

export const INSERT_MARK = "suggestionInsert";
export const DELETE_MARK = "suggestionDelete";

export interface SuggestionMarkRange {
  id: string;
  kind: "insert" | "delete";
  from: number;
  to: number;
  authorId: string;
  authorName: string;
  createdAt: number;
  color: string;
  text: string;
}

export interface SuggestionBlock {
  id: string;
  suggestion: BlockSuggestion;
  pos: number;
  size: number;
  text: string;
}

/** One suggestion as the sidebar shows it. A replacement shares one id across an insert and a delete. */
export interface SuggestionItem {
  id: string;
  authorId: string;
  authorName: string;
  createdAt: number;
  color: string;
  kind: "insert" | "delete" | "replace" | "blockInsert" | "blockDelete" | "turn";
  text: string;
  from: number;
  fromType?: string;
}

function markInfo(mark: Mark, kind: "insert" | "delete"): Omit<SuggestionMarkRange, "from" | "to" | "text"> | null {
  const id = mark.attrs.id;
  if (typeof id !== "string" || !id) return null;
  return {
    id,
    kind,
    authorId: typeof mark.attrs.authorId === "string" ? mark.attrs.authorId : "",
    authorName: typeof mark.attrs.authorName === "string" ? mark.attrs.authorName : "",
    createdAt: typeof mark.attrs.createdAt === "number" ? mark.attrs.createdAt : 0,
    color: typeof mark.attrs.color === "string" ? mark.attrs.color : "",
  };
}

function suggestionMarkRangesUncached(doc: PMNode): SuggestionMarkRange[] {
  const ranges: SuggestionMarkRange[] = [];
  doc.descendants((node, pos) => {
    const text = node.isText && node.text ? node.text : node.isInline && node.isAtom ? node.type.name : null;
    if (!text) return;
    for (const mark of node.marks) {
      const kind = mark.type.name === INSERT_MARK ? "insert" : mark.type.name === DELETE_MARK ? "delete" : null;
      if (!kind) continue;
      const info = markInfo(mark, kind);
      if (!info) continue;
      ranges.push({ ...info, from: pos, to: pos + node.nodeSize, text });
    }
    if (node.isAtom) return false;
  });
  return ranges;
}

function suggestionBlocksUncached(doc: PMNode): SuggestionBlock[] {
  const blocks: SuggestionBlock[] = [];
  doc.descendants((node, pos) => {
    const suggestion = decodeBlockSuggestion(node.attrs.suggestion);
    if (!suggestion) return;
    blocks.push({ id: suggestion.id, suggestion, pos, size: node.nodeSize, text: node.textContent });
  });
  return blocks;
}

/** Suggestions in document order. Insert and delete marks that share an id are one replacement. */
function suggestionItemsUncached(doc: PMNode): SuggestionItem[] {
  const byId = new Map<string, SuggestionItem>();
  const order: string[] = [];
  const touch = (id: string, from: number) => {
    if (!byId.has(id)) order.push(id);
    return from;
  };
  for (const range of suggestionMarkRanges(doc)) {
    touch(range.id, range.from);
    const current = byId.get(range.id);
    if (!current) {
      byId.set(range.id, {
        id: range.id,
        authorId: range.authorId,
        authorName: range.authorName,
        createdAt: range.createdAt,
        color: range.color,
        kind: range.kind,
        text: range.text,
        from: range.from,
      });
      continue;
    }
    if (current.kind !== range.kind && (current.kind === "insert" || current.kind === "delete")) current.kind = "replace";
    if (range.kind === "insert") current.text = range.text;
    current.from = Math.min(current.from, range.from);
  }
  for (const block of suggestionBlocks(doc)) {
    if (byId.has(block.id)) continue;
    // The first half of a split is only a marker; the second half's tag is the pending change.
    if (block.suggestion.kind === "split" && block.suggestion.head) continue;
    touch(block.id, block.pos);
    const split = block.suggestion.kind === "split";
    // A split tag left on its own (the pasted blocks were deleted) still reads as an inserted break.
    const kind =
      block.suggestion.kind === "insert" || split ? "blockInsert" : block.suggestion.kind === "delete" ? "blockDelete" : "turn";
    byId.set(block.id, {
      id: block.id,
      authorId: block.suggestion.authorId,
      authorName: block.suggestion.authorName,
      createdAt: block.suggestion.createdAt,
      color: block.suggestion.color,
      kind,
      text: split ? "" : block.text,
      from: block.pos,
      fromType: block.suggestion.fromType,
    });
  }
  return order.map((id) => byId.get(id)!);
}

function blockSuggestionDecorationsUncached(doc: PMNode): DecorationSet {
  const decorations: Decoration[] = [];
  for (const block of suggestionBlocks(doc)) {
    const kind = block.suggestion.kind;
    // The second half of a split paragraph is not new text; it is not highlighted.
    if (kind === "split") continue;
    decorations.push(
      Decoration.node(block.pos, block.pos + block.size, {
        class: `blockcn-suggestion-block blockcn-suggestion-block-${kind}`,
        style: `--blockcn-suggestion-color: ${block.suggestion.color}`,
        "data-suggestion-block": block.id,
      }),
    );
  }
  return DecorationSet.create(doc, decorations);
}

/**
 * Each is a walk of the whole document. The sidebar, the decorations, and the
 * commands ask for the same document; selection-only transactions keep it.
 * Results are cached per document and must not be mutated.
 */
function cachedByDoc<T>(compute: (doc: PMNode) => T): (doc: PMNode) => T {
  const cache = new WeakMap<PMNode, T>();
  return (doc) => {
    let value = cache.get(doc);
    if (value === undefined) {
      value = compute(doc);
      cache.set(doc, value);
    }
    return value;
  };
}

export const suggestionMarkRanges = cachedByDoc(suggestionMarkRangesUncached);
export const suggestionBlocks = cachedByDoc(suggestionBlocksUncached);
/** Suggestions in document order. Insert and delete marks that share an id are one replacement. */
export const suggestionItems = cachedByDoc(suggestionItemsUncached);
export const blockSuggestionDecorations = cachedByDoc(blockSuggestionDecorationsUncached);
