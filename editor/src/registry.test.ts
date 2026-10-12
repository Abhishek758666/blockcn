import { describe, expect, it } from "vitest";
import registry from "../registry.json";

// Every source file, keyed by repo-relative path ("src/…").
const sources = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>(["./**/*.{ts,tsx,css}", "!./**/*.test.{ts,tsx}"], {
      query: "?raw",
      import: "default",
      eager: true,
    }),
  ).map(([key, value]) => [`src/${key.slice(2)}`, value]),
);

// Provided by a shadcn project itself, not by this registry.
const PROVIDED = [/^src\/lib\/utils\.ts$/];

type Item = {
  name: string;
  registryDependencies?: string[];
  dependencies?: string[];
  files: { path: string }[];
};
const items = registry.items as Item[];
const byName = new Map(items.map((item) => [item.name, item]));

function closure(item: Item, seen = new Set<string>()): Set<string> {
  if (seen.has(item.name)) return new Set();
  seen.add(item.name);
  const files = new Set(item.files.map((file) => file.path));
  for (const dep of item.registryDependencies ?? []) {
    const name = /\/r\/([^/]+)\.json$/.exec(dep)?.[1];
    const next = name ? byName.get(name) : undefined;
    if (next) for (const file of closure(next, seen)) files.add(file);
  }
  return files;
}

/** A source path for an "@/…" or relative import from `from`, or null. */
function resolve(spec: string, from: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
  else {
    const parts = from.split("/").slice(0, -1);
    for (const part of spec.split("/")) {
      if (part === "..") parts.pop();
      else if (part !== ".") parts.push(part);
    }
    base = parts.join("/");
  }
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`]) {
    if (candidate in sources) return candidate;
  }
  return null;
}

describe("registry.json", () => {
  it.each(items.map((item) => [item.name, item] as const))(
    "%s ships every @/ file its files import (directly or via registryDependencies)",
    (_name, item) => {
      const available = closure(item);
      const missing: string[] = [];
      for (const file of item.files) {
        const source = sources[file.path];
        expect(source, `${file.path} exists`).toBeDefined();
        for (const match of source.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["']((?:@\/|\.\.?\/)[^"'?]+)[^"']*["']/g)) {
          const target = resolve(match[1], file.path);
          if (!target) {
            missing.push(`${file.path} → ${match[1]} (no such file)`);
            continue;
          }
          if (!available.has(target) && !PROVIDED.some((re) => re.test(target))) {
            missing.push(`${file.path} → ${target}`);
          }
        }
      }
      expect(missing).toEqual([]);
    },
  );

  it("editor-shell's install closure excludes export, media, Excalidraw, mermaid, cytoscape, and yjs", () => {
    const forbiddenItems = new Set(["export-menu", "media-blocks", "excalidraw-block"]);
    const forbiddenPackages = new Set(["@excalidraw/excalidraw", "mermaid", "cytoscape", "yjs"]);
    const seen = new Set<string>();
    const walk = (name: string) => {
      if (seen.has(name)) return;
      seen.add(name);
      const item = byName.get(name);
      if (!item) return;
      for (const dep of item.registryDependencies ?? []) {
        const next = /\/r\/([^/]+)\.json$/.exec(dep)?.[1];
        if (next) walk(next);
      }
    };
    walk("editor-shell");

    const installed = [...seen].filter((name) => forbiddenItems.has(name));
    const packages = new Set<string>();
    for (const name of seen) {
      for (const dep of byName.get(name)?.dependencies ?? []) packages.add(packageName(dep));
      for (const file of byName.get(name)?.files ?? []) {
        const source = sources[file.path] ?? "";
        for (const match of source.matchAll(/(?:from\s+|import\s*\(\s*)["']([^"']+)["']/g)) {
          const spec = match[1];
          if (spec.startsWith(".") || spec.startsWith("@/")) continue;
          packages.add(packageName(spec));
        }
      }
    }
    const pulled = [...packages].filter((name) => forbiddenPackages.has(name));
    expect(installed).toEqual([]);
    expect(pulled).toEqual([]);
  });
});

function packageName(spec: string): string {
  if (spec.startsWith("@")) {
    const [scope, name] = spec.split("/");
    return `${scope}/${name}`;
  }
  return spec.split("/")[0];
}
