import { common } from "lowlight";
import { describe, expect, it } from "vitest";
import { loadCodeLanguage, lowlight } from "@/components/editor/blocks/codeLanguages";
import { CODE_LANGUAGES } from "@/components/editor/blocks/languages";

describe("Q2: code languages", () => {
  it("ships a small built-in set and loads the rest on demand", async () => {
    expect(lowlight.registered("plaintext")).toBe(true);
    expect(lowlight.registered("javascript")).toBe(false);
    expect(await loadCodeLanguage("javascript")).toBe(true);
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

  it("R9: every grammar in lowlight's `common` set (and its aliases) is built in or loads on demand", async () => {
    for (const language of Object.keys(common)) {
      expect(await loadCodeLanguage(language), language).toBe(true);
      expect(lowlight.registered(language), language).toBe(true);
    }
    for (const alias of ["yml", "rs", "c++", "cs", "golang", "kt", "rb", "toml", "patch", "gql", "pl", "vb", "mk"]) {
      expect(await loadCodeLanguage(alias), alias).toBe(true);
      expect(lowlight.registered(alias), alias).toBe(true);
    }
  });
});
