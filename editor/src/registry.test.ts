import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import registry from "../registry.json";
import editorPackage from "../package.json";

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
// Supplied by the project (shadcn's utils item and its components/ui), not by a blockcn item.
// The editor-ui test below checks that every components/ui import is one of its registryDependencies.
const PROVIDED = [/^src\/lib\/utils\.ts$/, /^src\/components\/ui\/[\w-]+\.tsx$/];

type Item = {
  name: string;
  registryDependencies?: string[];
  dependencies?: string[];
  meta?: { version?: string };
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
  // The Radix file of a per-library set (kit.radix.tsx), as Vite and tsconfig.app.json resolve it.
  for (const candidate of [base, `${base}.radix.tsx`, `${base}.radix.ts`, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`]) {
    if (candidate in sources) return candidate;
  }
  return null;
}

/** Every file in any registry item's install closure. */
function registrySources(): Map<string, string> {
  const files = new Map<string, string>();
  for (const item of items) {
    for (const path of closure(item)) {
      const source = sources[path];
      if (source !== undefined) files.set(path, source);
    }
  }
  return files;
}

function demoEnvViolations(files: Map<string, string>): string[] {
  const hits: string[] = [];
  for (const [path, source] of files) {
    if (source.includes("import.meta.env")) hits.push(`${path} reads import.meta.env`);
    if (source.includes("src/demo")) hits.push(`${path} references src/demo`);
  }
  return hits;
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

  // yjs is not excluded: @tiptap/extension-drag-handle imports @tiptap/y-tiptap, whose peer is yjs,
  // so editor-shell declares both or the app does not build (npm skips peers with legacy-peer-deps).
  it("editor-shell's install closure excludes export, media, Excalidraw, mermaid, and cytoscape", () => {
    const forbiddenItems = new Set(["export-menu", "media-blocks", "excalidraw-block"]);
    const forbiddenPackages = new Set(["@excalidraw/excalidraw", "mermaid", "cytoscape"]);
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

  // A new feature item has to be listed here or `@blockcn/all` silently omits it.
  it("all installs the editor and every add-on, and not the non-React editor", () => {
    const bundled = new Set(["editor-ui", "editor-core", "editor-icons", "editor-vanilla", "editor", "kit", "all"]);
    const expected = items.map((item) => item.name).filter((name) => !bundled.has(name)).sort();
    const declared = (byName.get("all")?.registryDependencies ?? [])
      .map((dep) => /\/r\/([^/]+)\.json$/.exec(dep)?.[1])
      .filter((name): name is string => name !== undefined)
      .sort();
    expect(declared).toEqual(expected);
    expect(byName.get("all")?.files).toEqual([]);
  });

  // The editor renders with the project's own shadcn components. This build is the Radix one
  // (blockcn.dev serves it to radix-* styles only), so it uses Radix's API, `asChild` included.
  // Every component it imports has to be a dependency of editor-ui, so `shadcn add` installs
  // the ones the project is missing.
  it("shipped editor files import shadcn components only from @/components/ui, all listed by editor-ui", () => {
    const editorUi = items.find((item) => item.name === "editor-ui");
    const declared = new Set(editorUi?.registryDependencies ?? []);
    const problems: string[] = [];
    for (const [path, source] of registrySources()) {
      for (const match of source.matchAll(/from\s+["']([^"']+)["']/g)) {
        const spec = match[1]!;
        if (/(^|\/)editor\/ui\//.test(spec)) problems.push(`${path}: ${spec} (components/editor/ui no longer exists)`);
        const ui = spec.match(/^@\/components\/ui\/([\w-]+)$/);
        if (ui && !declared.has(ui[1]!)) problems.push(`${path}: ${spec} is not a registryDependency of editor-ui`);
        if (!ui && /(^|\/)components\/ui\//.test(spec)) problems.push(`${path}: ${spec} (import it as @/components/ui/<name>)`);
      }
    }
    expect(problems).toEqual([]);
  });

  // scripts/build-registry.mjs writes the Base UI and React Aria builds by swapping each `.radix`
  // file for its `.base` / `.aria` sibling at the same target, so all three must exist and export
  // the same names.
  it("each per-library file has a Radix, Base UI, and React Aria version with the same exports, installed at one path", () => {
    const problems: string[] = [];
    const names = (source: string) =>
      [...source.matchAll(/^export (?:async )?(?:function|const|type|interface|class) (\w+)|^export \{([^}]*)\}/gm)]
        .flatMap((match) => (match[1] ? [match[1]] : match[2]!.split(",").map((name) => name.trim().split(/\s+as\s+/).pop()!)))
        .filter(Boolean)
        .sort();
    for (const item of items) {
      for (const file of item.files as { path: string; target?: string }[]) {
        if (!/\.radix\.tsx?$/.test(file.path)) continue;
        const target = file.path.replace(".radix.", ".");
        if (file.target !== target) problems.push(`${file.path} should target ${target}`);
        const radix = names(sources[file.path]!);
        for (const library of ["base", "aria"]) {
          const sibling = file.path.replace(".radix.", `.${library}.`);
          if (sources[sibling] === undefined) problems.push(`${sibling} is missing`);
          else if (names(sources[sibling]).join() !== radix.join()) problems.push(`${file.path} and ${sibling} export different names`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  // Two items shipping one file overwrite each other's copy once their versions differ.
  it("each file is shipped by one item only", () => {
    const owners = new Map<string, string[]>();
    for (const item of items) for (const file of item.files) owners.set(file.path, [...(owners.get(file.path) ?? []), item.name]);
    expect([...owners].filter(([, names]) => names.length > 1)).toEqual([]);
  });

  it("registry files do not read import.meta.env or src/demo", () => {
    expect(demoEnvViolations(registrySources())).toEqual([]);
  });

  it("flags an import.meta.env read put back into a registry file", () => {
    const files = registrySources();
    const [path, source] = [...files.entries()][0]!;
    files.set(path, `${source}\nconst leaked = import.meta.env.DEV;\n`);
    expect(demoEnvViolations(files).some((line) => line.includes("import.meta.env"))).toBe(true);
    files.set(path, `${source}\nimport { demo } from "src/demo/addons";\n`);
    expect(demoEnvViolations(files).some((line) => line.includes("src/demo"))).toBe(true);
  });

  it("pins each dependency to the version the editor is tested with", () => {
    const declared = editorPackage.dependencies as Record<string, string>;
    const problems: string[] = [];
    for (const item of items) {
      expect(item.meta?.version, item.name).toMatch(/^\d+\.\d+\.\d+$/);
      for (const dep of item.dependencies ?? []) {
        const name = packageName(dep);
        const range = declared[name];
        const pinned = dep.slice(name.length + 1);
        const installed = installedVersions(name);
        if (SHARED_WITH_SHADCN.has(name)) {
          // A caret, never an exact pin: the app already has these, and `npm install x@1.2.3`
          // downgrades a newer copy (radix-ui 1.6.6 under shadcn's 1.8.1 bundled ~40 nested copies).
          if (!/^\^\d+\.\d+\.\d+$/.test(pinned)) problems.push(`${item.name} pins ${dep}; use a caret range`);
          else if (!installed.some((version) => rangeAllows(pinned, version))) problems.push(`${dep} does not match installed ${installed.join(", ")}`);
          continue;
        }
        if (!installed.includes(pinned)) problems.push(`${item.name} has ${dep}, installed ${installed.join(", ") || "nowhere"}`);
        else if (range && !rangeAllows(range, pinned)) problems.push(`${dep} is outside package.json ${range}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it.each(items.map((item) => [item.name, item] as const))(
    "%s does not pull another item's packages",
    (_name, item) => {
      const seen = new Set<string>();
      const walk = (name: string) => {
        if (seen.has(name)) return;
        seen.add(name);
        const next = byName.get(name);
        if (!next) return;
        for (const dep of next.registryDependencies ?? []) {
          const child = /\/r\/([^/]+)\.json$/.exec(dep)?.[1];
          if (child) walk(child);
        }
      };
      walk(item.name);
      const pulled = new Set<string>();
      for (const name of seen) {
        for (const dep of byName.get(name)?.dependencies ?? []) pulled.add(packageName(dep));
      }
      const foreign = [...pulled].filter((pkg) => {
        const owners = OWNED_BY[pkg];
        return owners !== undefined && !owners.some((owner) => seen.has(owner));
      });
      expect(foreign).toEqual([]);
    },
  );
});

/**
 * Packages that belong to specific registry items. Other items must not install them.
 * yjs and y-tiptap are not listed: every install needs them through editor-shell's drag handle.
 */
const OWNED_BY: Record<string, readonly string[]> = {
  "@excalidraw/excalidraw": ["excalidraw-block"],
  mermaid: ["excalidraw-block"],
  cytoscape: ["excalidraw-block"],
  "@hocuspocus/provider": ["collaboration"],
  katex: ["math"],
};

/** Every shadcn app already has these (`shadcn init` installs them); items declare a minimum, not a pin. */
const SHARED_WITH_SHADCN = new Set(["radix-ui"]);

/** Supplied by every React app the registry installs into. */
const HOST_PACKAGES = new Set(["react", "react-dom"]);

function itemClosure(name: string, seen = new Set<string>()): Set<string> {
  if (seen.has(name)) return seen;
  seen.add(name);
  for (const dep of byName.get(name)?.registryDependencies ?? []) {
    const child = /\/r\/([^/]+)\.json$/.exec(dep)?.[1];
    if (child) itemClosure(child, seen);
  }
  return seen;
}

/** Bare package imports (static and dynamic) in an item's own files that no item in its closure declares. */
export function undeclaredImports(
  item: Item,
  read: (path: string) => string | undefined = (path) => sources[path],
): string[] {
  const declared = new Set<string>();
  for (const name of itemClosure(item.name)) {
    for (const dep of byName.get(name)?.dependencies ?? []) declared.add(packageName(dep));
  }
  const missing: string[] = [];
  for (const file of item.files) {
    if (!/\.(ts|tsx)$/.test(file.path)) continue;
    // Comments can quote an import (`await import("docx")` in a JSDoc example).
    const source = (read(file.path) ?? "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const match of source.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["']([^"']+)["']/g)) {
      const spec = match[1]!;
      if (spec.startsWith(".") || spec.startsWith("@/")) continue;
      const pkg = packageName(spec);
      if (HOST_PACKAGES.has(pkg) || declared.has(pkg)) continue;
      missing.push(`${file.path} imports ${pkg}`);
    }
  }
  return missing;
}

describe("registry dependencies", () => {
  it.each(items.map((item) => [item.name, item] as const))(
    "%s declares every package its files import (itself or via registryDependencies)",
    (_name, item) => {
      expect(undeclaredImports(item)).toEqual([]);
    },
  );

  it("flags a lazily imported package that the item does not declare (how versions missed yjs)", () => {
    // math's closure (math, editor-core) declares no yjs, so a lazy import of it must be reported.
    const math = byName.get("math")!;
    const probe: Item = { ...math, files: [{ path: "probe.ts" }] };
    const read = () => 'export async function load() {\n  return import("yjs");\n}\n';
    expect(undeclaredImports(probe, read)).toEqual(["probe.ts imports yjs"]);
  });
});

function installedVersions(name: string): string[] {
  const found = new Set<string>();
  for (const file of [`node_modules/${name}/package.json`, `../node_modules/${name}/package.json`]) {
    try {
      found.add(JSON.parse(readFileSync(file, "utf8")).version as string);
    } catch {
      // Not hoisted here.
    }
  }
  const slug = name.replace("/", "+");
  for (const store of ["node_modules/.pnpm", "../node_modules/.pnpm"]) {
    let dirs: string[] = [];
    try {
      dirs = readdirSync(store);
    } catch {
      continue;
    }
    for (const dir of dirs) {
      if (!dir.startsWith(`${slug}@`)) continue;
      const version = dir.slice(slug.length + 1).split("_")[0];
      if (version) found.add(version);
    }
  }
  return [...found];
}

/** package.json ranges are exact or caret. The installed version has to fit. */
function rangeAllows(range: string, version: string): boolean {
  if (range === version || range === `^${version}`) return true;
  const caret = /^[\^~]?(\d+)\.(\d+)\.(\d+)/.exec(range);
  const got = /^(\d+)\.(\d+)\.(\d+)/.exec(version);
  if (!caret || !got) return false;
  const min = caret.slice(1).map(Number);
  const cur = got.slice(1).map(Number);
  if (range.startsWith("^") && min[0] !== cur[0]) return false;
  if (range.startsWith("^") && min[0] === 0 && min[1] !== cur[1]) return false;
  for (let i = 0; i < 3; i += 1) {
    if (cur[i]! > min[i]!) return true;
    if (cur[i]! < min[i]!) return false;
  }
  return true;
}

function packageName(spec: string): string {
  const atVersion = spec.startsWith("@") ? spec.slice(1).lastIndexOf("@") : spec.lastIndexOf("@");
  const bare = atVersion === -1 ? spec : spec.startsWith("@") ? `@${spec.slice(1, atVersion + 1)}` : spec.slice(0, atVersion);
  if (bare.startsWith("@")) {
    const [scope, name] = bare.split("/");
    return `${scope}/${name}`;
  }
  return bare.split("/")[0] ?? bare;
}
