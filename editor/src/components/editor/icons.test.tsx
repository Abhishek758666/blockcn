import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Names that are meant to draw the same thing. Any other two icons sharing artwork is a bug:
 * the free icon set has no glyph for many editor actions, and a stand-in (a pencil for Bold,
 * three dots for the drag grip) once shipped that way.
 */
const ALIASES: readonly (readonly string[])[] = [
  ["AlertTriangle", "MessageSquareWarning"],
  ["ArrowDownToLine", "Download", "FileDown"],
  ["ArrowUpRight", "ExternalLink"],
  ["ArrowUpToLine", "FileUp", "Upload"],
  ["Blocks", "Puzzle"],
  ["BookOpen", "Library"],
  ["Boxes", "Package"],
  ["Check", "CheckIcon"],
  ["ChevronDown", "ChevronDownIcon"],
  ["ChevronRight", "ChevronRightIcon"],
  ["Code", "Code2", "CodeXml"],
  ["Delete", "Trash2"],
  ["File", "FileType"],
  ["FileType2", "Newspaper", "StickyNote"],
  ["Image", "ImageIcon"],
  ["Layers", "Layers2"],
  ["MessageSquare", "MessageSquareText"],
  ["Moon", "MoonIcon"],
  ["Sparkles", "Wand2"],
  ["Sun", "SunIcon"],
  ["X", "XIcon"],
];

function iconArtwork(): Map<string, string> {
  const source = readFileSync(path.join(__dirname, "icons.tsx"), "utf8");
  const icons = new Map<string, string>();
  for (const match of source.matchAll(/export const (\w+) = \/\* @__PURE__ \*\/ createIcon\("[^"]+", (\[.*?\])\);/g)) {
    icons.set(match[1], match[2]);
  }
  return icons;
}

describe("icons", () => {
  it("gives every icon its own artwork, apart from listed aliases", () => {
    const icons = iconArtwork();
    expect(icons.size).toBeGreaterThan(100);
    const byArtwork = new Map<string, string[]>();
    for (const [name, artwork] of icons) byArtwork.set(artwork, [...(byArtwork.get(artwork) ?? []), name]);
    const shared = [...byArtwork.values()].filter((names) => names.length > 1).map((names) => names.sort().join(", "));
    const allowed = ALIASES.map((names) => [...names].sort().join(", "));
    expect(shared.sort()).toEqual(allowed.sort());
  });

  it("marks every icon pure, so apps only bundle the icons they import", () => {
    const source = readFileSync(path.join(__dirname, "icons.tsx"), "utf8");
    const calls = source.match(/= (?:\/\* @__PURE__ \*\/ )?createIcon\(/g) ?? [];
    const pure = source.match(/= \/\* @__PURE__ \*\/ createIcon\(/g) ?? [];
    expect(calls.length).toBeGreaterThan(100);
    expect(pure.length).toBe(calls.length);
  });

  it("draws the drag grip as two columns of dots", () => {
    const grip = JSON.parse(iconArtwork().get("GripVertical")!) as string[];
    const columns = new Set(grip.map((d) => /^M([\d.]+)/.exec(d)?.[1]));
    expect(grip).toHaveLength(6);
    expect(columns.size).toBe(2);
  });
});
