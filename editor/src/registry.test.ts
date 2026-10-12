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

type Item = { name: string; registryDependencies?: string[]; files: { path: string }[] };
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

function resolve(spec: string): string | null {
  const base = `src/${spec.slice(2)}`;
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
        for (const match of source.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["'](@\/[^"']+)["']/g)) {
          const target = resolve(match[1]);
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
});
