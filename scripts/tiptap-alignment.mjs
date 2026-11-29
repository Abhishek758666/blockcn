/**
 * Installs the app the way a user would (plain `npm install`, no .npmrc flags, no
 * hand-pinning) and fails when any installed @tiptap package, nested copies included,
 * is not the version the registry pins. The registry items list every Tiptap package
 * and peer at those versions, so a mismatch here means an item is missing a pin.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";

export const TIPTAP_VERSION = "3.29.0";
export const EXPECTED = { "@tiptap/y-tiptap": "3.0.9" };

/** Every @tiptap/* package under `nodeModules`, including nested node_modules. */
export function installedTiptap(nodeModules, found = [], depth = 0) {
  if (depth > 6 || !existsSync(nodeModules)) return found;
  for (const entry of readdirSync(nodeModules, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === ".bin") continue;
    const scoped = entry.name.startsWith("@");
    const packages = scoped
      ? readdirSync(path.join(nodeModules, entry.name), { withFileTypes: true })
          .filter((child) => child.isDirectory())
          .map((child) => path.join(entry.name, child.name))
      : [entry.name];
    for (const name of packages) {
      const dir = path.join(nodeModules, name);
      if (name.startsWith("@tiptap/")) {
        const manifest = path.join(dir, "package.json");
        if (existsSync(manifest)) {
          found.push({ name, version: JSON.parse(readFileSync(manifest, "utf8")).version, dir });
        }
      }
      installedTiptap(path.join(dir, "node_modules"), found, depth + 1);
    }
  }
  return found;
}

/** Packages whose installed version is not the pinned one. */
export function tiptapVersionProblems(packages) {
  return packages
    .filter(({ name, version }) => version !== (EXPECTED[name] ?? TIPTAP_VERSION))
    .map(({ name, version, dir }) => `${name}@${version} at ${dir} (expected ${EXPECTED[name] ?? TIPTAP_VERSION})`);
}

function npmInstall(project) {
  return new Promise((resolve, reject) => {
    const child = spawn("npm", ["install", "--no-audit", "--no-fund"], { cwd: project, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`npm install exited ${code}`))));
  });
}

export async function installAndCheckTiptap(project) {
  if (existsSync(path.join(project, ".npmrc"))) {
    throw new Error(`${project}/.npmrc exists; the check must install with npm defaults, as the docs say users do`);
  }
  await npmInstall(project);
  const problems = tiptapVersionProblems(installedTiptap(path.join(project, "node_modules")));
  if (problems.length > 0) {
    throw new Error(`Tiptap versions are mixed after a plain npm install:\n${problems.join("\n")}`);
  }
}
