import { paletteExportColors } from "./colorPalette";

/** Palette names that match `--blockcn-text-*` and `--blockcn-highlight-*`. */
export const MENTION_COLORS = ["blue", "green", "purple", "pink", "orange", "brown", "red", "yellow"] as const;

export type MentionColor = (typeof MENTION_COLORS)[number];

/**
 * Stable color for a person. The same id always maps to the same swatch,
 * so a mention looks the same in the document, the suggestion list, and export.
 */
export function mentionColor(id: string): MentionColor {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 33 + id.charCodeAt(index)) >>> 0;
  }
  return MENTION_COLORS[hash % MENTION_COLORS.length] ?? "blue";
}

/** Inline style for a standalone HTML export. Same light swatch the editor paints. */
export function mentionExportStyle(id: string): string {
  const pair = paletteExportColors(mentionColor(id)) ?? { text: "#337ea9", background: "#e7f3f8" };
  return `background:${pair.background};color:${pair.text};border-radius:4px;padding:0 4px`;
}
