/**
 * After `shadcn build`, stamp each file's content with the item version and
 * write a pinned copy at public/r/v<version>/<item>.json.
 * Source files are not modified. Running twice keeps a single header.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const registryDir = path.join(root, "editor/public/r");

export function stampContent(content, itemName, version, filePath) {
  const css = filePath.endsWith(".css");
  const stamp = css ? `/* blockcn ${itemName}@${version} */\n` : `// blockcn ${itemName}@${version}\n`;
  const stampLine = css ? /\/\* blockcn [\w-]+@[\d.]+ \*\/\n/ : /\/\/ blockcn [\w-]+@[\d.]+\n/;
  const directive = content.match(/^(["']use client["'];?\n)/);
  const head = directive ? directive[1] : "";
  const body = (head ? content.slice(head.length) : content).replace(stampLine, "");
  return head + stamp + body;
}

/**
 * Point registryDependencies at the same item versions, so a pin does not follow latest.
 * A per-base URL keeps its base: `/r/radix/x.json` → `/r/radix/v0.1.0/x.json`.
 */
export function versionedRegistryDependencies(deps, versions) {
  return deps.map((dep) =>
    dep.replace(/^(https?:\/\/[^/]+)\/r\/(?:(radix|base|aria)\/)?([^/]+)\.json$/, (full, origin, base, name) => {
      const version = versions[name];
      if (!version) return full;
      return `${origin}/r/${base ? `${base}/` : ""}v${version}/${name}.json`;
    }),
  );
}

export function stampRegistry(dir) {
  const versions = {};
  const items = [];
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".json") || name === "registry.json") continue;
    const file = path.join(dir, name);
    const json = JSON.parse(readFileSync(file, "utf8"));
    const version = json.meta?.version;
    if (!version || !Array.isArray(json.files)) continue;
    versions[json.name] = version;
    items.push({ file, json, version });
  }
  for (const { file, json, version } of items) {
    json.files = json.files.map((entry) => {
      if (typeof entry.content !== "string") return entry;
      return { ...entry, content: stampContent(entry.content, json.name, version, entry.path) };
    });
    writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
    const pinned = structuredClone(json);
    if (Array.isArray(pinned.registryDependencies)) {
      pinned.registryDependencies = versionedRegistryDependencies(pinned.registryDependencies, versions);
    }
    const destDir = path.join(dir, `v${version}`);
    mkdirSync(destDir, { recursive: true });
    writeFileSync(path.join(destDir, path.basename(file)), `${JSON.stringify(pinned, null, 2)}\n`);
  }
  return items.map(({ json, version }) => `${json.name}@${version}`);
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const dir = process.argv[2] ? path.resolve(process.argv[2]) : registryDir;
  const stamped = stampRegistry(dir);
  console.log(`stamped ${stamped.join(", ")}`);
}
