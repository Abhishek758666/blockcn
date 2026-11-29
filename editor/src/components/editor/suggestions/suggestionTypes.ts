/** How new edits are applied. `viewing` blocks edits; accept and reject still work. */
export type SuggestionMode = "editing" | "suggesting" | "viewing";

export interface SuggestionAuthor {
  id: string;
  name: string;
  /** Overrides the palette colour stored on each suggestion. */
  color?: string;
}

/**
 * A block-level suggestion stored on the node's `suggestion` attribute.
 * `split` marks the second half of a text block that a suggested paste split in
 * two: rejecting that suggestion joins this block back onto the block before it.
 * The tag lives on the half itself, so deleting the half also forgets the split.
 */
export interface BlockSuggestion {
  id: string;
  kind: "insert" | "delete" | "turn" | "split";
  authorId: string;
  authorName: string;
  createdAt: number;
  color: string;
  /** `split` only: this tag marks the first half of the split text block. */
  head?: boolean;
  /** `split` only, on the second half: the first half carries the `head` tag, so reject joins only with that block. */
  paired?: boolean;
  /** The block type before Turn into. */
  fromType?: string;
  /** Attributes to restore on reject, without `suggestion` or `blockId`. */
  fromAttrs?: Record<string, unknown>;
}

export { SUGGESTION_META } from "../../../editor-core/changeMeta";
export const SUGGESTION_MODE_META = "blockcnSuggestionMode";

const PALETTE = ["#15803d", "#1d4ed8", "#b45309", "#be185d", "#6d28d9", "#0e7490", "#b91c1c", "#4338ca"];

export function suggestionColor(author: SuggestionAuthor): string {
  if (author.color) return author.color;
  let hash = 0;
  for (let index = 0; index < author.id.length; index += 1) hash = (hash * 33 + author.id.charCodeAt(index)) >>> 0;
  return PALETTE[hash % PALETTE.length]!;
}

export function newSuggestionId(): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export function encodeBlockSuggestion(value: BlockSuggestion): string {
  return JSON.stringify(value);
}

export function decodeBlockSuggestion(value: unknown): BlockSuggestion | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<BlockSuggestion>;
    if (!parsed || typeof parsed.id !== "string" || !parsed.id) return null;
    if (parsed.kind !== "insert" && parsed.kind !== "delete" && parsed.kind !== "turn" && parsed.kind !== "split") return null;
    return {
      id: parsed.id,
      kind: parsed.kind,
      authorId: typeof parsed.authorId === "string" ? parsed.authorId : "",
      authorName: typeof parsed.authorName === "string" ? parsed.authorName : "",
      createdAt: typeof parsed.createdAt === "number" ? parsed.createdAt : 0,
      color: typeof parsed.color === "string" ? parsed.color : PALETTE[0]!,
      head: parsed.head === true ? true : undefined,
      paired: parsed.paired === true ? true : undefined,
      fromType: typeof parsed.fromType === "string" ? parsed.fromType : undefined,
      fromAttrs: parsed.fromAttrs && typeof parsed.fromAttrs === "object" ? parsed.fromAttrs : undefined,
    };
  } catch {
    return null;
  }
}
