/**
 * Named text and highlight colours. The mark stores a CSS variable
 * (`var(--blockcn-text-red)`), and `editor.css` supplies a light and a dark
 * value. `export` is the light colour written into standalone HTML.
 * Keep those hex values in sync with editor.css.
 */
export interface ColorSwatch {
  name: string;
  /** Looks up a translated name in `messages.colors`; `name` is the fallback. */
  id?: string;
  /** Stored on the mark. `null` clears the colour (the Default swatch). */
  value: string | null;
  /** Swatch fill. Defaults to `value`. Omit both for an empty slash. */
  preview?: string;
  /** Light-theme colour used by HTML export. */
  export?: string;
}

const TEXT_LIGHT = {
  gray: "#787774",
  brown: "#9f6b53",
  orange: "#d9730d",
  yellow: "#cb912f",
  green: "#448361",
  blue: "#337ea9",
  purple: "#9065b0",
  pink: "#c14c8a",
  red: "#d44c47",
} as const;

const HIGHLIGHT_LIGHT = {
  gray: "#f1f1ef",
  brown: "#f4eeee",
  orange: "#fbecdd",
  yellow: "#fbf3db",
  green: "#edf3ec",
  blue: "#e7f3f8",
  purple: "#f6f3f9",
  pink: "#faf1f5",
  red: "#fdebec",
} as const;

type PaletteName = keyof typeof TEXT_LIGHT;

const NAMES: { id: PaletteName; name: string }[] = [
  { id: "gray", name: "Gray" },
  { id: "brown", name: "Brown" },
  { id: "orange", name: "Orange" },
  { id: "yellow", name: "Yellow" },
  { id: "green", name: "Green" },
  { id: "blue", name: "Blue" },
  { id: "purple", name: "Purple" },
  { id: "pink", name: "Pink" },
  { id: "red", name: "Red" },
];

function namedSwatches(kind: "text" | "highlight", light: Record<PaletteName, string>): ColorSwatch[] {
  return NAMES.map(({ id, name }) => ({
    name,
    id,
    value: `var(--blockcn-${kind}-${id})`,
    export: light[id],
  }));
}

export const TEXT_PALETTE: readonly ColorSwatch[] = [
  { name: "Default", id: "default", value: null, preview: "var(--foreground)" },
  ...namedSwatches("text", TEXT_LIGHT),
];

export const HIGHLIGHT_PALETTE: readonly ColorSwatch[] = [
  { name: "Default", id: "default", value: null },
  ...namedSwatches("highlight", HIGHLIGHT_LIGHT),
];

const EXPORT_COLORS = new Map<string, string>();
for (const swatch of [...TEXT_PALETTE, ...HIGHLIGHT_PALETTE]) {
  if (swatch.value && swatch.export) EXPORT_COLORS.set(swatch.value, swatch.export);
}

/** Light-theme colour for a stored token. Hex and unknown values pass through. */
export function resolvePaletteColor(color: string): string {
  return EXPORT_COLORS.get(color) ?? color;
}

const SAFE_CSS_COLOR = [
  /^#[0-9a-f]{3,8}$/i,
  /^(?:rgba?|hsla?)\(\s*[\d.%\s,/+-]+\)$/i,
  /^[a-z]{3,24}$/i,
  /^var\(--[a-z0-9-]+\)$/i,
];

/**
 * A stored colour that is safe to write into exported CSS: a palette token
 * (as its light hex), or a plain hex, rgb/hsl, named, or `var(--name)` colour.
 * Anything else, such as a value that closes the declaration, is null.
 */
export function exportCssColor(color: unknown): string | null {
  if (typeof color !== "string") return null;
  const resolved = resolvePaletteColor(color.trim());
  return SAFE_CSS_COLOR.some((pattern) => pattern.test(resolved)) ? resolved : null;
}

/** Light text and highlight hex for a palette name. Standalone HTML has no theme CSS. */
export function paletteExportColors(name: string): { text: string; background: string } | null {
  if (!(name in TEXT_LIGHT)) return null;
  const id = name as PaletteName;
  return { text: TEXT_LIGHT[id], background: HIGHLIGHT_LIGHT[id] };
}
