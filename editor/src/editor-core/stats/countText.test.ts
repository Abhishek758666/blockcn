import { describe, expect, it } from "vitest";
import { countText } from "./countText";
import { readingTimeMinutes } from "./countDocument";

describe("countText", () => {
  it("counts words, characters, and characters without spaces", () => {
    expect(countText("Hello world")).toEqual({ words: 2, characters: 11, charactersNoSpaces: 10 });
    expect(countText("don't")).toEqual({ words: 1, characters: 5, charactersNoSpaces: 5 });
    expect(countText("well-known")).toEqual({ words: 1, characters: 10, charactersNoSpaces: 10 });
  });

  it("counts each CJK character as a word", () => {
    expect(countText("你好").words).toBe(2);
    expect(countText("Hello 你好").words).toBe(3);
    expect(countText("あア가").words).toBe(3);
    expect(countText("👍").characters).toBe(1);
  });

  it("rounds reading time up from 200 words per minute", () => {
    expect(readingTimeMinutes(0)).toBe(0);
    expect(readingTimeMinutes(1)).toBe(1);
    expect(readingTimeMinutes(200)).toBe(1);
    expect(readingTimeMinutes(201)).toBe(2);
  });
});
