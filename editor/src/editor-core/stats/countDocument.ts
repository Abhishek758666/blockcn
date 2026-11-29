import { getChangedRanges } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { Transaction } from "@tiptap/pm/state";
import { addTextStats, countText, EMPTY_TEXT_STATS, type TextStats } from "./countText";

/** A textblock or a block atom, plus the text inside textblocks. */
export interface BlockStats extends TextStats {
  blocks: number;
}

const EMPTY_BLOCKS: BlockStats = { ...EMPTY_TEXT_STATS, blocks: 0 };

/** Reading speed for {@link readingTimeMinutes}. */
export const WORDS_PER_MINUTE = 200;

/** Minutes to read `words`, rounded up. An empty document is 0. */
export function readingTimeMinutes(words: number): number {
  if (words <= 0) return 0;
  return Math.ceil(words / WORDS_PER_MINUTE);
}

export type StatsLimit = { mode: "characters" | "words"; max: number };

/** One limit. A character limit wins when both numbers are present. */
export function parseLimit(limit?: { characters?: number; words?: number } | null): StatsLimit | null {
  if (!limit) return null;
  if (typeof limit.characters === "number") return { mode: "characters", max: Math.max(0, limit.characters) };
  if (typeof limit.words === "number") return { mode: "words", max: Math.max(0, limit.words) };
  return null;
}

/** How many of the limited unit are left. Null when nothing is limited. */
export function remainingCount(limit: StatsLimit | null, stats: TextStats): number | null {
  if (!limit) return null;
  const used = limit.mode === "words" ? stats.words : stats.characters;
  return Math.max(0, limit.max - used);
}

function sameText(a: TextStats | null, b: TextStats | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.words === b.words && a.characters === b.characters && a.charactersNoSpaces === b.charactersNoSpaces;
}

export { sameText };

/**
 * Textblocks and block atoms whose start lies in `[from, to)`. Atom children
 * are skipped, so an image's alt text is not part of the count.
 */
export function measureRange(doc: PMNode, from: number, to: number): BlockStats {
  if (to <= from) return EMPTY_BLOCKS;
  const start = Math.max(0, from);
  const end = Math.min(to, doc.content.size);
  let words = 0;
  let characters = 0;
  let charactersNoSpaces = 0;
  let blocks = 0;
  doc.nodesBetween(start, end, (node, pos) => {
    if (node.isAtom) {
      if (node.isBlock && pos >= start && pos < end) blocks += 1;
      return false;
    }
    if (node.isTextblock) {
      if (pos >= start && pos < end) {
        blocks += 1;
        const text = countText(node.textContent);
        words += text.words;
        characters += text.characters;
        charactersNoSpaces += text.charactersNoSpaces;
      }
      return false;
    }
    return undefined;
  });
  return { words, characters, charactersNoSpaces, blocks };
}

export function measureDocument(doc: PMNode): BlockStats {
  return measureRange(doc, 0, doc.content.size);
}

/** Selected text, one textblock at a time so a word cannot cross a block. */
export function measureSelection(doc: PMNode, from: number, to: number): TextStats {
  if (to <= from) return EMPTY_TEXT_STATS;
  let total = EMPTY_TEXT_STATS;
  let chunk = "";
  const flush = () => {
    if (!chunk) return;
    total = addTextStats(total, countText(chunk));
    chunk = "";
  };
  doc.nodesBetween(from, to, (node, pos) => {
    // Text nodes report as atoms in this ProseMirror version. Read them before that check.
    if (node.isText) {
      const start = Math.max(from, pos) - pos;
      const end = Math.min(to, pos + node.nodeSize) - pos;
      if (end > start && node.text) chunk += node.text.slice(start, end);
      return false;
    }
    if (node.isAtom) return false;
    if (node.isTextblock) {
      flush();
      return true;
    }
    if (node.isBlock) flush();
    return true;
  });
  flush();
  return total;
}

/** The textblock or block atom that contains `pos`, when `pos` is inside one. */
function containingBlock(doc: PMNode, pos: number): { from: number; to: number } | null {
  const clamped = Math.max(0, Math.min(pos, doc.content.size));
  const $pos = doc.resolve(clamped);
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const node = $pos.node(depth);
    if (node.isTextblock || (node.isAtom && node.isBlock)) {
      return { from: $pos.before(depth), to: $pos.after(depth) };
    }
  }
  return null;
}

function expand(doc: PMNode, from: number, to: number): { from: number; to: number } {
  const endPos = to > from ? to - 1 : from;
  const start = containingBlock(doc, from);
  const end = containingBlock(doc, endPos);
  return {
    from: Math.min(start?.from ?? from, end?.from ?? from),
    to: Math.max(start?.to ?? to, end?.to ?? to, to),
  };
}

function mergeRanges(ranges: { from: number; to: number }[]): { from: number; to: number }[] {
  const sorted = [...ranges].sort((a, b) => a.from - b.from || a.to - b.to);
  const merged: { from: number; to: number }[] = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && range.from <= last.to) last.to = Math.max(last.to, range.to);
    else merged.push({ from: range.from, to: range.to });
  }
  return merged;
}

function subtract(base: BlockStats, extra: BlockStats): BlockStats {
  return {
    words: base.words - extra.words,
    characters: base.characters - extra.characters,
    charactersNoSpaces: base.charactersNoSpaces - extra.charactersNoSpaces,
    blocks: base.blocks - extra.blocks,
  };
}

function addBlocks(base: BlockStats, extra: BlockStats): BlockStats {
  return {
    words: base.words + extra.words,
    characters: base.characters + extra.characters,
    charactersNoSpaces: base.charactersNoSpaces + extra.charactersNoSpaces,
    blocks: base.blocks + extra.blocks,
  };
}

function sane(stats: BlockStats): boolean {
  return (
    stats.words >= 0 &&
    stats.characters >= 0 &&
    stats.charactersNoSpaces >= 0 &&
    stats.blocks >= 0 &&
    stats.charactersNoSpaces <= stats.characters
  );
}

/**
 * Updates totals from the ranges this transaction changed. Each range grows to
 * the textblocks it touches, because a word can extend past the edited characters.
 * A result that goes negative is recounted from the new document.
 */
export function recount(before: PMNode, tr: Transaction, prev: BlockStats): BlockStats {
  const ranges = getChangedRanges(tr);
  if (ranges.length === 0) return measureDocument(tr.doc);
  let next = prev;
  const oldRanges = mergeRanges(ranges.map((range) => expand(before, range.oldRange.from, range.oldRange.to)));
  const newRanges = mergeRanges(ranges.map((range) => expand(tr.doc, range.newRange.from, range.newRange.to)));
  for (const range of oldRanges) next = subtract(next, measureRange(before, range.from, range.to));
  for (const range of newRanges) next = addBlocks(next, measureRange(tr.doc, range.from, range.to));
  return sane(next) ? next : measureDocument(tr.doc);
}
