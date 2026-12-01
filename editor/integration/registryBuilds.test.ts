import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ARIA_BUNDLED, ariaRegistry, baseRegistry, rebaseRegistryDependencies } from "../../scripts/build-registry.mjs";

const editorDir = path.resolve(import.meta.dirname, "..");
const registry = JSON.parse(readFileSync(path.join(editorDir, "registry.json"), "utf8"));
const editorUi = (items: { name: string }[]) => items.find((item) => item.name === "editor-ui") as (typeof registry.items)[number];

describe("per-library registry builds", () => {
  it("keeps each build's blockcn dependencies inside its own folder", () => {
    expect(rebaseRegistryDependencies(["https://blockcn.dev/r/editor-core.json", "utils"], "aria")).toEqual([
      "https://blockcn.dev/r/aria/editor-core.json",
      "utils",
    ]);
  });

  it("Base UI: swaps each .radix file for its .base sibling at the same target, and radix-ui for @base-ui/react", () => {
    const ui = editorUi(baseRegistry(registry).items);
    for (const file of ui.files) {
      expect(file.path).not.toMatch(/\.radix\./);
      expect(existsSync(path.join(editorDir, file.path)), file.path).toBe(true);
    }
    expect(ui.dependencies.some((dep: string) => dep.startsWith("radix-ui"))).toBe(false);
    expect(ui.dependencies.some((dep: string) => dep.startsWith("@base-ui/react"))).toBe(true);
  });

  it("React Aria: bundles the Radix copies the editor cannot take from aria-nova, and depends on the rest", () => {
    const ui = editorUi(ariaRegistry(registry).items);
    const source = editorUi(registry.items);
    for (const name of ARIA_BUNDLED) {
      const file = ui.files.find((entry: { target?: string }) => entry.target === `src/components/editor/ui/${name}.tsx`);
      expect(file?.path, name).toBe(`src/components/ui/${name}.tsx`);
      expect(existsSync(path.join(editorDir, file!.path)), name).toBe(true);
    }
    // Every shadcn component editor-ui needs comes from exactly one place.
    const fromProject = ui.registryDependencies.filter((dep: string) => dep !== "utils");
    expect([...fromProject, ...ARIA_BUNDLED].sort()).toEqual(source.registryDependencies.filter((dep: string) => dep !== "utils").sort());
    // tsconfig.aria.json type-checks the editor against exactly these aria-nova files.
    const aria = readFileSync(path.join(editorDir, "tsconfig.aria.json"), "utf8");
    for (const name of fromProject) expect(aria, name).toContain(`"@/components/ui/${name}": ["./src/components/ui-aria/${name}.tsx"]`);
  });
});
