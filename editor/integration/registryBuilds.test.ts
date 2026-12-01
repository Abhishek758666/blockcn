import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LIBRARY_PACKAGES, libraryRegistry, rebaseRegistryDependencies } from "../../scripts/build-registry.mjs";

const editorDir = path.resolve(import.meta.dirname, "..");
const registry = JSON.parse(readFileSync(path.join(editorDir, "registry.json"), "utf8"));

/** Packages from a component library that a file imports. */
function libraryImports(source: string) {
  return [...source.matchAll(/from "(radix-ui|@radix-ui\/[\w-]+|@base-ui\/react[\w/-]*|react-aria-components|cmdk)"/g)].map((match) => match[1]);
}

describe("per-library registry builds", () => {
  it("keeps each build's blockcn dependencies inside its own folder", () => {
    expect(rebaseRegistryDependencies(["https://blockcn.dev/r/editor-core.json", "utils"], "aria")).toEqual([
      "https://blockcn.dev/r/aria/editor-core.json",
      "utils",
    ]);
  });

  it.each(["radix", "base", "aria"] as const)("the %s build imports only its own library", (library) => {
    const own = { radix: /^radix-ui$/, base: /^@base-ui\/react/, aria: /^react-aria-components$/ }[library];
    const built = libraryRegistry(registry, library);
    for (const item of built.items) {
      for (const file of item.files) {
        expect(file.path, file.path).not.toMatch(library === "radix" ? /\.(base|aria)\./ : /\.radix\./);
        expect(existsSync(path.join(editorDir, file.path)), file.path).toBe(true);
        if (!file.path.endsWith(".tsx")) continue;
        for (const spec of libraryImports(readFileSync(path.join(editorDir, file.path), "utf8"))) {
          expect(spec, `${item.name}: ${file.path}`).toMatch(own);
        }
      }
      for (const dep of item.dependencies ?? []) {
        for (const other of Object.entries(LIBRARY_PACKAGES).filter(([name]) => name !== library)) {
          expect(dep.startsWith(other[1].replace(/@[^@]*$/, "")), `${item.name} depends on ${dep}`).toBe(false);
        }
      }
    }
  });
});
