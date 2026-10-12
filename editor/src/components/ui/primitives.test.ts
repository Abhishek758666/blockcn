import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const src = join(dirname(fileURLToPath(import.meta.url)), "../..");
const uiDir = join(src, "components/ui");
const editorUiDir = join(src, "components/editor/ui");

describe("S4: one UI primitive source", () => {
  it("a primitive that exists in components/ui is only re-exported from editor/ui", () => {
    const shared = new Set(readdirSync(uiDir));
    const duplicates = readdirSync(editorUiDir).filter((name) => shared.has(name) && name.endsWith(".tsx"));
    expect(duplicates.length).toBeGreaterThan(0);
    for (const name of duplicates) {
      const source = readFileSync(join(editorUiDir, name), "utf8");
      const moduleName = name.replace(/\.tsx$/, "");
      expect(source, name).toBe(`export * from "@/components/ui/${moduleName}";\n`);
    }
  });
});
