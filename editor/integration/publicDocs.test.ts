import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { docProblems, publicExports, renderPublicApi } from "../../scripts/check-public-docs.mjs";

describe("public API docs", () => {
  it("gives every index.ts export a summary and a registry category", () => {
    const exports = publicExports();
    expect(exports.length).toBeGreaterThan(40);
    expect(docProblems(exports)).toEqual([]);
    expect(new Set(exports.map((item) => item.name)).size).toBe(exports.length);
  });

  it("matches the generated reference page", () => {
    const page = path.resolve(import.meta.dirname, "../../docs/content/docs/public-api.mdx");
    expect(readFileSync(page, "utf8")).toBe(renderPublicApi());
  });

  it("reports a missing summary", () => {
    expect(docProblems([{ name: "Editor", summary: "", category: "editor-shell" }])).toEqual([
      "Editor has no TSDoc summary",
    ]);
  });
});
