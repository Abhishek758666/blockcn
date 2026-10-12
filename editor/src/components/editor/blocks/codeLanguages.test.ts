import { describe, expect, it } from "vitest";
import { loadCodeLanguage, lowlight } from "@/components/editor/blocks/codeLanguages";
import { CODE_LANGUAGES } from "@/components/editor/blocks/languages";

describe("Q2: code languages", () => {
  it("ships a small built-in set and loads the rest on demand", async () => {
    expect(lowlight.registered("javascript")).toBe(true);
    expect(lowlight.registered("rust")).toBe(false);
    expect(await loadCodeLanguage("rust")).toBe(true);
    expect(lowlight.registered("rust")).toBe(true);
    expect(await loadCodeLanguage("klingon")).toBe(false);
  });

  it("every language in the picker is built in or loadable", async () => {
    for (const language of CODE_LANGUAGES) {
      expect(await loadCodeLanguage(language === "html" ? "xml" : language), language).toBe(true);
    }
  });
});
