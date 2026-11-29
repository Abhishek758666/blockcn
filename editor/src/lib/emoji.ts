import { Extension } from "@tiptap/core";
import { normalizeSearchText } from "../editor-core/slash/items";

export const EMOJI_CATEGORIES = [
  "smileys",
  "people",
  "animals",
  "food",
  "travel",
  "activities",
  "objects",
  "symbols",
  "flags",
] as const;

export type EmojiCategory = (typeof EMOJI_CATEGORIES)[number] | "recent";

export interface EmojiItem {
  id: string;
  label: string;
  emoji: string;
  category?: EmojiCategory;
  /** Extra search words. The built-in set has none; a custom set can. */
  keywords?: readonly string[];
  /** A Fitzpatrick modifier can be appended. ZWJ sequences stay as they are. */
  skin?: boolean;
  /** Category label in the `:` list. Not an emoji. */
  heading?: boolean;
}

/** A list, or a function that loads one. A function is not imported with the editor. */
export type EmojiSource = readonly EmojiItem[] | (() => Promise<readonly EmojiItem[]>);

export interface EmojiOptions {
  /** Replaces the Unicode set for this editor. */
  data?: EmojiSource;
  /** Remember and show recently used emoji. Default true. */
  recent?: boolean;
}

const SKIN_MODIFIERS = ["", "\u{1F3FB}", "\u{1F3FC}", "\u{1F3FD}", "\u{1F3FE}", "\u{1F3FF}"];
const TONE_KEY = "blockcn-emoji-skin";
const RECENT_KEY = "blockcn-emoji-recent";
const RECENT_LIMIT = 16;

/** Shown immediately, before the Unicode set has loaded. */
export const EMOJI_ITEMS: readonly EmojiItem[] = [
  { id: "smile", label: "smile", emoji: "😀" },
  { id: "grin", label: "grin", emoji: "😁" },
  { id: "joy", label: "joy", emoji: "😂" },
  { id: "heart", label: "heart", emoji: "❤️" },
  { id: "fire", label: "fire", emoji: "🔥" },
  { id: "bulb", label: "bulb", emoji: "💡" },
  { id: "check", label: "check", emoji: "✅" },
  { id: "warn", label: "warning", emoji: "⚠️" },
  { id: "star", label: "star", emoji: "⭐" },
  { id: "rocket", label: "rocket", emoji: "🚀" },
  { id: "wave", label: "wave", emoji: "👋", skin: true },
  { id: "tada", label: "tada", emoji: "🎉" },
  { id: "eyes", label: "eyes", emoji: "👀" },
  { id: "thumbsup", label: "thumbsup", emoji: "👍", skin: true },
  { id: "sparkles", label: "sparkles", emoji: "✨" },
  { id: "memo", label: "memo", emoji: "📝" },
];

const aliasByEmoji = new Map(EMOJI_ITEMS.map((item) => [item.emoji, item]));

let loaded: readonly EmojiItem[] | null = null;
let pending: Promise<readonly EmojiItem[]> | null = null;

/** The short list until {@link loadEmojiDataset} resolves, then the Unicode set. */
export function emojiItems(): readonly EmojiItem[] {
  return loaded ?? EMOJI_ITEMS;
}

/**
 * Loads the Unicode set once. Pass `source` to use a custom set instead.
 * The first `:` or an opened callout grid calls this.
 */
export function loadEmojiDataset(source?: EmojiSource): Promise<readonly EmojiItem[]> {
  if (typeof source === "function") return source();
  if (source) return Promise.resolve(source);
  if (loaded) return Promise.resolve(loaded);
  pending ??= import("./emojiData").then(async (mod) => {
    const meta = await import("./emojiMeta");
    loaded = meta.annotateEmoji(mod.EMOJI_DATA);
    return loaded;
  });
  return pending;
}

/** 0 is the default yellow. 1–5 are light to dark. Storage failures return 0. */
export function skinTone(): number {
  try {
    const value = Number(localStorage.getItem(TONE_KEY));
    return value >= 1 && value <= 5 ? value : 0;
  } catch {
    return 0;
  }
}

export function setSkinTone(tone: number) {
  try {
    localStorage.setItem(TONE_KEY, String(tone >= 1 && tone <= 5 ? tone : 0));
  } catch {
    // Private mode and disabled storage still let the picker work.
  }
}

/** Appends a skin-tone modifier. Sequences that already join people with ZWJ are unchanged. */
export function applySkinTone(emoji: string, tone: number, skin?: boolean): string {
  if (!skin || tone <= 0 || tone > 5 || emoji.includes("\u200D")) return emoji;
  const modifier = SKIN_MODIFIERS[tone];
  if (!modifier) return emoji;
  const chars = [...emoji];
  return chars[0] + modifier + chars.slice(1).join("");
}

/** Newest first, capped. Storage failures return an empty list. */
export function recentEmoji(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string").slice(0, RECENT_LIMIT) : [];
  } catch {
    return [];
  }
}

export function rememberEmoji(emoji: string) {
  if (!emoji) return;
  const next = [emoji, ...recentEmoji().filter((item) => item !== emoji)].slice(0, RECENT_LIMIT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Private mode and disabled storage still let the picker work.
  }
}

function searchable(item: EmojiItem, names: Readonly<Record<string, string>>): string {
  const alias = aliasByEmoji.get(item.emoji);
  return normalizeSearchText(
    [item.label, item.id, names[item.id], alias?.label, alias?.id, alias ? names[alias.id] : undefined, ...(item.keywords ?? [])]
      .filter((part): part is string => Boolean(part))
      .join(" "),
  );
}

/** Emoji whose name, shortcode, translated name, or keywords contain `query`. */
export function filterEmoji(
  query: string,
  names: Readonly<Record<string, string>> = {},
  source: readonly EmojiItem[] = emojiItems(),
): EmojiItem[] {
  const q = normalizeSearchText(query.trim());
  if (!q) return [...source];
  return source.filter((item) => searchable(item, names).includes(q));
}

/**
 * Rows for the `:` list. An empty query starts with recents, then one emoji
 * from each category. A query is the first eight matches.
 */
export function emojiMenuItems(
  query: string,
  names: Readonly<Record<string, string>>,
  source: readonly EmojiItem[],
  options: { recent?: boolean } = {},
): EmojiItem[] {
  const matches = filterEmoji(query, names, source);
  if (query.trim()) return matches.slice(0, 8);
  const out: EmojiItem[] = [];
  if (options.recent !== false) {
    const tone = skinTone();
    const recent = recentEmoji().flatMap((glyph) => {
      const found = source.find((item) => item.emoji === glyph || applySkinTone(item.emoji, tone, item.skin) === glyph);
      return found ? [{ ...found, emoji: glyph, skin: false }] : [];
    });
    if (recent.length) {
      out.push({ id: "category-recent", label: "recent", emoji: "", heading: true, category: "recent" });
      out.push(...recent.slice(0, 8));
    }
  }
  const seen = new Set(out.map((item) => item.id));
  for (const category of EMOJI_CATEGORIES) {
    const first = source.find((item) => item.category === category && !seen.has(item.id));
    if (!first) continue;
    out.push({ id: `category-${category}`, label: category, emoji: "", heading: true, category });
    out.push(first);
  }
  return out.length ? out : matches.slice(0, 8);
}

/** Options from `emoji()`, or the built-in set with recents on. */
export function emojiSettings(editor: { storage: unknown } | null): { data?: EmojiSource; recent: boolean } {
  const storage = (editor?.storage as { emojiPicker?: { data?: EmojiSource; recent?: boolean } } | undefined)?.emojiPicker;
  return { data: storage?.data, recent: storage?.recent !== false };
}

/** Stores a custom emoji set on one editor. The `:` list and the callout grid read it. */
export const EmojiPicker = Extension.create<EmojiOptions>({
  name: "emojiPicker",

  addStorage() {
    return {
      data: this.options.data,
      recent: this.options.recent !== false,
    };
  },
});
