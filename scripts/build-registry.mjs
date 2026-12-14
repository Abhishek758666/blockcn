/**
 * Builds the registry, one folder per component library (see docs/content/docs/installation.mdx):
 *
 *   public/r/radix/   built from editor/registry.json, as written: the editor's `.radix` files
 *                     (kit.radix.tsx) use Radix's API on the project's own components/ui.
 *                     blockcn.dev serves it to radix-*, new-york, and default styles.
 *   public/r/base/    the same items with every `X.radix.tsx` file swapped for its
 *                     `X.base.tsx` sibling at the same target path, and radix-ui swapped for
 *                     @base-ui/react. Served to base-* styles.
 *   public/r/aria/    the same, with `X.aria.tsx` and react-aria-components. Served to aria-*.
 *   public/r/<item>.json  the Radix build again, for the base-less URLs.
 *
 * Only the `.radix`/`.base`/`.aria` files differ between builds; everything else is shared and
 * no build contains another library's code. Each item's registryDependencies on other blockcn
 * items point into its own folder, so a Radix install never pulls a Base UI file, and so on.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PRODUCTION_REGISTRY_URL, registryUrl, rewriteRegistryHost } from "./registry-host.mjs";
import { stampRegistry } from "./stamp-registry.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const editorDir = path.join(root, "editor");
const outDir = path.join(editorDir, "public/r");

/** The package each library's per-library files import, in place of radix-ui. */
export const LIBRARY_PACKAGES = {
  radix: "radix-ui@^1.8.1",
  base: "@base-ui/react@^1.9.0",
  aria: "react-aria-components@^1.22.1",
};

/** `https://blockcn.dev/r/x.json` → `https://blockcn.dev/r/<library>/x.json`. Other URLs and bare names are kept. */
export function rebaseRegistryDependencies(deps, library) {
  return deps.map((dep) => dep.replace(/^(https?:\/\/[^/]+\/r)\/([^/]+\.json)$/, `$1/${library}/$2`));
}

/** editor/registry.json as `library`'s build: `.radix.` sources swapped for `.<library>.`, same targets. */
export function libraryRegistry(registry, library) {
  if (library === "radix") return registry;
  return {
    ...registry,
    items: registry.items.map((item) => ({
      ...item,
      files: (item.files ?? []).map((file) =>
        /\.radix\.tsx?$/.test(file.path) ? { ...file, path: file.path.replace(".radix.", `.${library}.`) } : file,
      ),
      dependencies: item.dependencies?.map((dep) => (dep.replace(/(?<=.)@[^@]*$/, "") === "radix-ui" ? LIBRARY_PACKAGES[library] : dep)),
    })),
  };
}

function rewriteDependencies(dir, library) {
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".json") || name === "registry.json") continue;
    const file = path.join(dir, name);
    const json = JSON.parse(readFileSync(file, "utf8"));
    if (!Array.isArray(json.registryDependencies)) continue;
    json.registryDependencies = rebaseRegistryDependencies(json.registryDependencies, library);
    writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
  }
}

function copyJson(from, to) {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    if (name.endsWith(".json")) cpSync(path.join(from, name), path.join(to, name));
  }
}

function build(library) {
  const registry = JSON.parse(readFileSync(path.join(editorDir, "registry.json"), "utf8"));
  const tmpDir = path.join(editorDir, "node_modules/.tmp");
  mkdirSync(tmpDir, { recursive: true });
  const file = path.join(tmpDir, `registry.${library}.json`);
  writeFileSync(file, JSON.stringify(libraryRegistry(registry, library), null, 2));
  const dir = path.join(outDir, library);
  execFileSync("npx", ["shadcn", "build", path.relative(editorDir, file), "--output", dir], { cwd: editorDir, stdio: "inherit" });
  rewriteDependencies(dir, library);
  console.log(`${library}: stamped ${stampRegistry(dir).join(", ")}`);
}

/** Point every built item, including pinned copies, at the public registry origin. */
export function rewriteRegistryTree(dir, origin) {
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) {
      rewriteRegistryTree(file, origin);
      continue;
    }
    if (!name.endsWith(".json")) continue;
    const text = readFileSync(file, "utf8");
    const next = rewriteRegistryHost(text, origin);
    if (next !== text) writeFileSync(file, next);
  }
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  rmSync(outDir, { recursive: true, force: true });
  for (const library of Object.keys(LIBRARY_PACKAGES)) build(library);
  // The base-less URLs (`/r/<item>.json`) get the Radix build; its dependencies stay in /r/radix/.
  copyJson(path.join(outDir, "radix"), outDir);
  const url = registryUrl();
  if (url !== PRODUCTION_REGISTRY_URL) {
    rewriteRegistryTree(outDir, `${url}/`);
    console.log(`registry host: ${url}`);
  }
}
