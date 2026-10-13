import { normalizeSearchText } from "../editor-core/slash/items";

export interface EmojiItem {
  id: string;
  label: string;
  emoji: string;
}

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
  { id: "wave", label: "wave", emoji: "👋" },
  { id: "tada", label: "tada", emoji: "🎉" },
  { id: "eyes", label: "eyes", emoji: "👀" },
  { id: "thumbsup", label: "thumbsup", emoji: "👍" },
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

/** Loads the Unicode set once. The first `:` or an opened callout grid calls this. */
export function loadEmojiDataset(): Promise<readonly EmojiItem[]> {
  if (loaded) return Promise.resolve(loaded);
  pending ??= import("./emojiData").then((mod) => {
    loaded = mod.EMOJI_DATA;
    return loaded;
  });
  return pending;
}

function searchable(item: EmojiItem, names: Readonly<Record<string, string>>): string {
  const alias = aliasByEmoji.get(item.emoji);
  return normalizeSearchText(
    [item.label, item.id, names[item.id], alias?.label, alias?.id, alias ? names[alias.id] : undefined]
      .filter((part): part is string => Boolean(part))
      .join(" "),
  );
}

/** Emoji whose name, shortcode, or translated name contains `query`. */
export function filterEmoji(
  query: string,
  names: Readonly<Record<string, string>> = {},
  source: readonly EmojiItem[] = emojiItems(),
): EmojiItem[] {
  const q = normalizeSearchText(query.trim());
  if (!q) return [...source];
  return source.filter((item) => searchable(item, names).includes(q));
}
