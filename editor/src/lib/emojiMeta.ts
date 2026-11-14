/**
 * First emoji of each Unicode group in `emojiData.ts` order.
 * Travel starts at the globes, after food and before jack-o-lantern.
 */
const GROUP_START: Record<string, string> = {
  grinning_face: "smileys",
  waving_hand: "people",
  monkey_face: "animals",
  grapes: "food",
  globe_showing_europe_africa: "travel",
  jack_o_lantern: "activities",
  glasses: "objects",
  atm_sign: "symbols",
  chequered_flag: "flags",
};

/**
 * Single-codepoint modifier bases, without the variation selector.
 * A joined sequence (health worker, family) is not in this set and does not take a skin tone.
 */
const SKIN_BASES = new Set(
  [
    "👋", "🤚", "🖐", "✋", "🖖", "🫱", "🫲", "🫳", "🫴", "🫷", "🫸", "👌", "🤌", "🤏", "✌", "🤞", "🫰", "🤟", "🤘", "🤙",
    "👈", "👉", "👆", "🖕", "👇", "☝", "🫵", "👍", "👎", "✊", "👊", "🤛", "🤜", "👏", "🙌", "🫶", "👐", "🤲", "🤝", "🙏",
    "✍", "💅", "🤳", "💪", "🦵", "🦶", "👂", "🦻", "👃",
    "👶", "🧒", "👦", "👧", "🧑", "👱", "👨", "🧔", "👩", "🧓", "👴", "👵",
    "🙍", "🙎", "🙅", "🙆", "💁", "🙋", "🧏", "🙇", "🤦", "🤷",
    "👮", "🕵", "💂", "🥷", "👷", "🤴", "👸", "👳", "👲", "🧕", "🤰", "🤱",
    "👼", "🎅", "🤶", "🦸", "🦹", "🧙", "🧚", "🧛", "🧜", "🧝",
    "💆", "💇", "🚶", "🧍", "🧎", "🏃", "💃", "🕺", "🛀", "🛌",
  ].map((emoji) => emoji.replace(/\uFE0F/g, "")),
);

type Annotated = {
  id: string;
  label: string;
  emoji: string;
  category?: string;
  keywords?: readonly string[];
  skin?: boolean;
};

function canTakeSkinTone(emoji: string): boolean {
  if (emoji.includes("\u200D")) return false;
  return SKIN_BASES.has(emoji.replace(/\uFE0F/g, ""));
}

/** Adds a category and a skin-tone flag. The data file itself stays `{ id, label, emoji }`. */
export function annotateEmoji<T extends Annotated>(items: readonly T[]): T[] {
  let category = "smileys";
  return items.map((item) => {
    const next = GROUP_START[item.id];
    if (next) category = next;
    return { ...item, category, skin: item.skin ?? canTakeSkinTone(item.emoji) };
  });
}
