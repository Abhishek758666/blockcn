import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEditor, fullSchemaExtensions } from "../test/editor";
import { EmojiPicker } from "./emoji";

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
    expect(source).toContain('import("./emojiMeta")');
    expect(source).not.toMatch(/from ["']\.\/emojiData["']/);
    expect(source).not.toMatch(/from ["']\.\/emojiMeta["']/);
    expect(source).not.toContain("🍕");
  });
});

describe("emoji picker extras", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("remembers a skin tone and ignores a storage failure", async () => {
    vi.resetModules();
    const { applySkinTone, setSkinTone, skinTone } = await import("./emoji");
    expect(skinTone()).toBe(0);
    setSkinTone(4);
    expect(skinTone()).toBe(4);
    expect(localStorage.getItem("blockcn-emoji-skin")).toBe("4");
    expect(applySkinTone("👋", 4, true)).toBe("👋🏾");
    expect(applySkinTone("👋", 0, true)).toBe("👋");
    expect(applySkinTone("❤️", 4, false)).toBe("❤️");
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("private");
    });
    expect(() => setSkinTone(2)).not.toThrow();
    setItem.mockRestore();
  });

  it("keeps recents newest-first and moves a repeat to the front", async () => {
    vi.resetModules();
    const { recentEmoji, rememberEmoji } = await import("./emoji");
    rememberEmoji("👍");
    rememberEmoji("🔥");
    rememberEmoji("👍");
    expect(recentEmoji()).toEqual(["👍", "🔥"]);
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("private");
    });
    expect(() => rememberEmoji("🎉")).not.toThrow();
    setItem.mockRestore();
    expect(recentEmoji()).toEqual(["👍", "🔥"]);
  });

  it("assigns categories and searches keywords on a custom set", async () => {
    vi.resetModules();
    const { EMOJI_ITEMS, emojiMenuItems, filterEmoji, loadEmojiDataset } = await import("./emoji");
    const all = await loadEmojiDataset();
    expect(all.find((item) => item.id === "grinning_face")?.category).toBe("smileys");
    expect(all.find((item) => item.id === "waving_hand")?.category).toBe("people");
    expect(all.find((item) => item.id === "pizza")?.category).toBe("food");
    expect(all.find((item) => item.id === "chequered_flag")?.category).toBe("flags");
    expect(all.find((item) => item.id === "waving_hand")?.skin).toBe(true);
    expect(all.some((item) => item.label.includes("skin tone"))).toBe(false);
    const custom = [{ id: "house", label: "house", emoji: "🏠", keywords: ["zuhause"], category: "travel" as const }];
    expect(filterEmoji("zuhause", {}, custom).map((item) => item.id)).toEqual(["house"]);
    expect(filterEmoji("lampe", { bulb: "lampe" }, EMOJI_ITEMS).some((item) => item.id === "bulb")).toBe(true);
    localStorage.setItem("blockcn-emoji-recent", JSON.stringify(["👍"]));
    const menu = emojiMenuItems("", {}, all, { recent: true });
    expect(menu[0]).toMatchObject({ heading: true, category: "recent" });
    expect(menu[1]?.emoji).toBe("👍");
    expect(menu.some((item) => item.heading && item.category === "food")).toBe(true);
    expect(emojiMenuItems("", {}, all, { recent: false }).some((item) => item.category === "recent")).toBe(false);
  });

  it("uses a custom set from emoji()", async () => {
    vi.resetModules();
    const { emojiSettings, loadEmojiDataset } = await import("./emoji");
    const data = [{ id: "house", label: "house", emoji: "🏠", keywords: ["zuhause"] }];
    const editor = createEditor("<p></p>", [...fullSchemaExtensions, EmojiPicker.configure({ data, recent: false })]);
    expect(emojiSettings(editor)).toMatchObject({ recent: false });
    expect(await loadEmojiDataset(emojiSettings(editor).data)).toEqual(data);
    editor.destroy();
  });
});
