/**
 * Builds the registry, one folder per component library (see docs/content/docs/installation.mdx):
 *
 *   public/r/radix/   built from editor/registry.json. Imports the project's own
 *                     components/ui with Radix's API. blockcn.dev serves it to radix-*,
 *                     new-york and default styles.
 *   public/r/base/    the same items with every `X.radix.tsx` file swapped for its
 *                     `X.base.tsx` sibling (same target path), and radix-ui swapped for
 *                     @base-ui/react. Served to base-* styles.
 *   public/r/aria/    React Aria's shadcn components are shaped differently (Popover and
 *                     Tooltip are the content, no *Content parts, Autocomplete instead of
 *                     cmdk, onPress/isSelected props). The editor uses the project's own
 *                     input, textarea, separator, and scroll-area, and brings Radix copies
 *                     of the rest under components/editor/ui (ARIA_BUNDLED). Served to aria-*.
 *   public/r/<item>.json  the Radix build again, for the base-less URLs.
 *
 * Each item's registryDependencies on other blockcn items point into its own folder, so a
 * Radix install never pulls a Base UI file, and so on.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stampRegistry } from "./stamp-registry.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const editorDir = path.join(root, "editor");
const outDir = path.join(editorDir, "public/r");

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

/** Components a React Aria project gets as bundled Radix copies (editor/src/components/ui/*). */
export const ARIA_BUNDLED = ["button", "toggle", "tabs", "command", "dialog", "dropdown-menu", "popover", "tooltip", "input-group"];

/** editor/registry.json as the React Aria build: editor-ui ships the bundled copies and depends on the rest. */
export function ariaRegistry(registry) {
  return {
    ...registry,
    items: registry.items.map((item) => {
      if (item.name !== "editor-ui") return item;
      return {
        ...item,
        files: [
          ...item.files,
          ...ARIA_BUNDLED.map((name) => ({
            path: `src/components/ui/${name}.tsx`,
            type: "registry:ui",
            target: `src/components/editor/ui/${name}.tsx`,
          })),
        ],
        registryDependencies: item.registryDependencies.filter((dep) => !ARIA_BUNDLED.includes(dep)),
        dependencies: [...new Set([...item.dependencies, "cmdk@^1.1.1", "class-variance-authority@^0.7.1", "cn@^0.5.2"])],
      };
    }),
  };
}

/** Points imports of the bundled components at components/editor/ui, in every built file. */
function rewriteBundledImports(dir) {
  const pattern = new RegExp(`(["'])@/components/ui/(${ARIA_BUNDLED.join("|")})\\1`, "g");
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".json") || name === "registry.json") continue;
    const file = path.join(dir, name);
    const json = JSON.parse(readFileSync(file, "utf8"));
    json.files = (json.files ?? []).map((entry) =>
      typeof entry.content === "string"
        ? { ...entry, content: entry.content.replace(pattern, "$1@/components/editor/ui/$2$1") }
        : entry,
    );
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

function build(registryFile, base, transform) {
  const dir = path.join(outDir, base);
  execFileSync("npx", ["shadcn", "build", registryFile, "--output", dir], { cwd: editorDir, stdio: "inherit" });
  rewriteDependencies(dir, base);
  transform?.(dir);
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

  const ariaFile = path.join(tmpDir, "registry.aria.json");
  writeFileSync(ariaFile, JSON.stringify(ariaRegistry(JSON.parse(readFileSync(path.join(editorDir, "registry.json"), "utf8"))), null, 2));
  build(path.relative(editorDir, ariaFile), "aria", rewriteBundledImports);

  // The base-less URLs (`/r/<item>.json`) get the Radix build; its dependencies stay in /r/radix/.
  copyJson(path.join(outDir, "radix"), outDir);
}
