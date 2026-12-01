/**
 * Builds the registry, one folder per component library (see docs/content/docs/installation.mdx):
 *
 *   public/r/radix/   built from editor/registry.json. Imports the project's own
 *                     components/ui with Radix's API. blockcn.dev serves it to radix-*,
 *                     new-york and default styles.
 *   public/r/legacy/  the frozen snapshot in editor/registry-legacy (bundled primitives under
 *                     components/editor/ui). Served to base-* and aria-* styles until their
 *                     own builds exist, and at the old base-less URLs (`/r/<item>.json`).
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

function copyJson(from, to) {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    if (name.endsWith(".json")) cpSync(path.join(from, name), path.join(to, name));
  }
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  rmSync(outDir, { recursive: true, force: true });

  const radixDir = path.join(outDir, "radix");
  execFileSync("npx", ["shadcn", "build", "--output", radixDir], { cwd: editorDir, stdio: "inherit" });
  rewriteDependencies(radixDir, "radix");
  console.log(`radix: stamped ${stampRegistry(radixDir).join(", ")}`);

  // Already stamped and already pointing at /r/legacy/; copied as is.
  copyJson(legacySource, path.join(outDir, "legacy"));
  copyJson(legacySource, outDir);
  console.log(`legacy: copied ${readdirSync(legacySource).filter((name) => name.endsWith(".json")).length} files`);
}
