export interface EmojiItem {
  id: string;
  label: string;
  emoji: string;
}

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

/** Emoji whose id, name or translated name (`names[id]`) contains `query`. */
export function filterEmoji(query: string, names: Readonly<Record<string, string>> = {}): EmojiItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...EMOJI_ITEMS];
  return EMOJI_ITEMS.filter(
    (item) => item.label.includes(q) || item.id.includes(q) || (names[item.id]?.toLowerCase().includes(q) ?? false),
  );
}
