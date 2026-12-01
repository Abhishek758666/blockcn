/**
 * Builds the registry, one folder per component library (see docs/content/docs/installation.mdx):
 *
 *   public/r/radix/   built from editor/registry.json. Imports the project's own
 *                     components/ui with Radix's API. blockcn.dev serves it to radix-*,
 *                     new-york and default styles.
 *   public/r/base/    the same items with every `X.radix.tsx` file swapped for its
 *                     `X.base.tsx` sibling (same target path), and radix-ui swapped for
 *                     @base-ui/react. Served to base-* styles.
 *   public/r/legacy/  the frozen snapshot in editor/registry-legacy (bundled primitives under
 *                     components/editor/ui). Served to aria-* styles until their build
 *                     exists, and at the old base-less URLs (`/r/<item>.json`).
 *
 * Each item's registryDependencies on other blockcn items point into its own folder, so a
 * Radix install never pulls a legacy file and the reverse.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stampRegistry } from "./stamp-registry.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const editorDir = path.join(root, "editor");
const outDir = path.join(editorDir, "public/r");
const legacySource = path.join(editorDir, "registry-legacy");

/** `https://blockcn.dev/r/x.json` → `https://blockcn.dev/r/<base>/x.json`. Other URLs and bare names are kept. */
export function rebaseRegistryDependencies(deps, base) {
  return deps.map((dep) => dep.replace(/^(https?:\/\/[^/]+\/r)\/([^/]+\.json)$/, `$1/${base}/$2`));
}

function rewriteDependencies(dir, base) {
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".json") || name === "registry.json") continue;
    const file = path.join(dir, name);
    const json = JSON.parse(readFileSync(file, "utf8"));
    if (!Array.isArray(json.registryDependencies)) continue;
    json.registryDependencies = rebaseRegistryDependencies(json.registryDependencies, base);
    writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
  }
}

/** Package swaps for the Base UI build; only the per-library files import these. */
const BASE_DEPENDENCIES = { "radix-ui": "@base-ui/react@^1.9.0" };

/** editor/registry.json as the Base UI build: `.radix.` sources swapped for `.base.`, same targets. */
export function baseRegistry(registry) {
  return {
    ...registry,
    items: registry.items.map((item) => ({
      ...item,
      files: (item.files ?? []).map((file) =>
        /\.radix\.tsx?$/.test(file.path) ? { ...file, path: file.path.replace(".radix.", ".base.") } : file,
      ),
      dependencies: item.dependencies?.map((dep) => {
        const name = dep.replace(/(?<=.)@[^@]*$/, "");
        return BASE_DEPENDENCIES[name] ?? dep;
      }),
    })),
  };
}

function build(registryFile, base) {
  const dir = path.join(outDir, base);
  execFileSync("npx", ["shadcn", "build", registryFile, "--output", dir], { cwd: editorDir, stdio: "inherit" });
  rewriteDependencies(dir, base);
  console.log(`${base}: stamped ${stampRegistry(dir).join(", ")}`);
}

function copyJson(from, to) {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    if (name.endsWith(".json")) cpSync(path.join(from, name), path.join(to, name));
  }
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  rmSync(outDir, { recursive: true, force: true });

  build("registry.json", "radix");

  const tmpDir = path.join(editorDir, "node_modules/.tmp");
  mkdirSync(tmpDir, { recursive: true });
  const baseFile = path.join(tmpDir, "registry.base.json");
  writeFileSync(baseFile, JSON.stringify(baseRegistry(JSON.parse(readFileSync(path.join(editorDir, "registry.json"), "utf8"))), null, 2));
  build(path.relative(editorDir, baseFile), "base");

  // Already stamped and already pointing at /r/legacy/; copied as is.
  copyJson(legacySource, path.join(outDir, "legacy"));
  copyJson(legacySource, outDir);
  console.log(`legacy: copied ${readdirSync(legacySource).filter((name) => name.endsWith(".json")).length} files`);
}
