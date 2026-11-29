import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import registry from "../../../registry.json";

const src = join(dirname(fileURLToPath(import.meta.url)), "../..");
const uiDir = join(src, "components/ui");
const editorUiDir = join(src, "components/editor/ui");

describe("one UI primitive source, owned by the editor", () => {
  it("components/editor/ui holds the implementation; components/ui only re-exports it", () => {
    const editorUi = new Set(readdirSync(editorUiDir).filter((name) => name.endsWith(".tsx")));
    const shared = readdirSync(uiDir).filter((name) => editorUi.has(name));
    expect(shared.length).toBeGreaterThan(0);
    for (const name of shared) {
      const moduleName = name.replace(/\.tsx$/, "");
      expect(readFileSync(join(uiDir, name), "utf8"), name).toBe(`export * from "../editor/ui/${moduleName}";\n`);
      expect(readFileSync(join(editorUiDir, name), "utf8"), name).not.toMatch(/^export \* from/);
    }
  });

  it("no registry item writes to the user's components/ui", () => {
    const writes = registry.items.flatMap((item) =>
      item.files
        .map((file) => ("target" in file && typeof file.target === "string" ? file.target : file.path))
        .filter((target) => /(^|\/)components\/ui\//.test(target))
        .map((target) => `${item.name} → ${target}`),
    );
    expect(writes).toEqual([]);
  });
});
