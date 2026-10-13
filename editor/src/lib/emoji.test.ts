import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "emoji.ts"), "utf8");

describe("emoji dataset", () => {
  it("serves the short list until the full set loads", async () => {
    vi.resetModules();
    const { filterEmoji, EMOJI_ITEMS } = await import("./emoji");
    expect(filterEmoji("")).toEqual([...EMOJI_ITEMS]);
    expect(filterEmoji("pizza")).toEqual([]);
    expect(filterEmoji("bulb").map((item) => item.emoji)).toContain("💡");
  });

  it("searches the Unicode set by name and shortcode", async () => {
    vi.resetModules();
    const { loadEmojiDataset, filterEmoji } = await import("./emoji");
    const all = await loadEmojiDataset();
    expect(all.length).toBeGreaterThan(1000);
    expect(all.some((item) => item.label.includes("skin tone"))).toBe(false);
    expect(filterEmoji("pizza").some((item) => item.emoji === "🍕")).toBe(true);
    expect(filterEmoji("PIZZA").some((item) => item.emoji === "🍕")).toBe(true);
    expect(filterEmoji("pinata").some((item) => item.emoji === "🪅")).toBe(true);
    expect(filterEmoji("light_bulb").some((item) => item.emoji === "💡")).toBe(true);
    expect(filterEmoji("bulb").some((item) => item.emoji === "💡")).toBe(true);
  });

  it("keeps the full set behind a dynamic import", () => {
    expect(source).toContain('import("./emojiData")');
    expect(source).not.toMatch(/from ["']\.\/emojiData["']/);
    expect(source).not.toContain("🍕");
  });
});
