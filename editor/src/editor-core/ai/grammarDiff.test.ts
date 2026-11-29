import { describe, expect, it } from "vitest";
import { appendGrammarDiff, diffWords } from "./grammarDiff";

describe("diffWords", () => {
  it("marks the words that changed and keeps the rest", () => {
    expect(diffWords("Helo world", "Hello world")).toEqual([
      { kind: "del", text: "Helo" },
      { kind: "ins", text: "Hello" },
      { kind: "same", text: " world" },
    ]);
  });

  it("renders the diff as text, not HTML", () => {
    const parent = document.createElement("div");
    appendGrammarDiff(parent, "Helo", "Hello <b>");
    expect(parent.querySelector("del")?.textContent).toBe("Helo");
    expect(parent.querySelector("ins")?.textContent).toBe("Hello <b>");
    expect(parent.innerHTML).not.toContain("<b>");
  });
});
