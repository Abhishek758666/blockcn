import { features, installItems, providerRegistry } from "../../docs/lib/editor-setup";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LIBRARY_PACKAGES, libraryRegistry, rebaseRegistryDependencies } from "../../scripts/build-registry.mjs";
import { PRODUCTION_REGISTRY_URL, registryUrl, rewriteRegistryHost } from "../../scripts/registry-host.mjs";

const editorDir = path.resolve(import.meta.dirname, "..");
const registry = JSON.parse(readFileSync(path.join(editorDir, "registry.json"), "utf8"));

/** Packages from a component library that a file imports. */
function libraryImports(source: string) {
  return [...source.matchAll(/from "(radix-ui|@radix-ui\/[\w-]+|@base-ui\/react[\w/-]*|react-aria-components|cmdk)"/g)].map((match) => match[1]);
}

describe("registry host", () => {
  it("stays on production unless the deploy names another site", () => {
    expect(registryUrl({})).toBe(PRODUCTION_REGISTRY_URL);
    expect(registryUrl({ NEXT_PUBLIC_SITE_URL: "https://blockcn.dev" })).toBe(PRODUCTION_REGISTRY_URL);
    expect(registryUrl({ NEXT_PUBLIC_SITE_URL: "https://www.blockcn.dev/" })).toBe(PRODUCTION_REGISTRY_URL);
    expect(registryUrl({ NEXT_PUBLIC_SITE_URL: "https://docs.blockcn.dev" })).toBe(PRODUCTION_REGISTRY_URL);
    expect(registryUrl({ NEXT_PUBLIC_SITE_URL: "https://staging.example.com" })).toBe("https://staging.example.com/r");
    expect(registryUrl({ BLOCKCN_REGISTRY_URL: "https://staging.example.com/r/" })).toBe("https://staging.example.com/r");
    expect(registryUrl({ NEXT_PUBLIC_REGISTRY_URL: "https://staging.example.com/r" })).toBe("https://staging.example.com/r");
  });

  it("rewrites dependency URLs onto the staging registry", () => {
    const text = '{"registryDependencies":["https://blockcn.dev/r/editor-core.json","https://blockcn.dev/r/radix/v0.1.0/editor-ui.json"]}';
    expect(rewriteRegistryHost(text, "https://staging.example.com/r/")).toBe(
      '{"registryDependencies":["https://staging.example.com/r/editor-core.json","https://staging.example.com/r/radix/v0.1.0/editor-ui.json"]}',
    );
  });
});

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

it("bundles exactly the installer options when every add-on is selected", () => {
  expect(installItems([])).toEqual(["editor"]);
  expect(installItems([features[0]])).toEqual(["editor", features[0].item]);
  expect(installItems(features)).toEqual(["editor", "all"]);
  const all = registry.items.find((item: { name: string }) => item.name === "all");
  expect([...all.registryDependencies].sort()).toEqual(
    ["editor-shell", ...features.map(feature => feature.item)].map(name => `${PRODUCTION_REGISTRY_URL}/${name}.json`).sort(),
  );
});

it.each(["base", "radix", "aria"] as const)("maps the %s alias to its own registry", (provider) => {
  const { namespace, url } = providerRegistry(PRODUCTION_REGISTRY_URL, provider);
  expect(namespace).toBe(`@blockcn-${provider}`);
  expect(url.replace("{name}", "kit")).toBe(`https://blockcn.dev/r/${provider}/kit.json`);
});
