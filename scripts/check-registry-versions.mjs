/**
 * Fails when a registry item's files change without a meta.version bump and a
 * CHANGELOG line (`editor-core 0.1.0`). Opt out with SKIP_REGISTRY_VERSION=1
 * or the PR label `skip-registry-version` (CI sets the env var from the label).
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function versionProblems({ items, baseItems, changed, changelog }) {
  const baseByName = new Map(baseItems.map((item) => [item.name, item]));
  const problems = [];
  for (const item of items) {
    const version = item.meta?.version;
    const baseVersion = baseByName.get(item.name)?.meta?.version;
    const touched = item.files.some((file) => changed.has(file.path) || changed.has(`editor/${file.path}`));
    if (!touched && version === baseVersion) continue;
    if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
      problems.push(`${item.name} needs meta.version (major.minor.patch)`);
      continue;
    }
    if (touched && version === baseVersion) {
      problems.push(`${item.name} files changed but meta.version is still ${version}`);
    }
    if (!changelog.includes(`${item.name} ${version}`)) {
      problems.push(`CHANGELOG.md is missing "${item.name} ${version}"`);
    }
  }
  return problems;
}

function git(args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" });
}

function resolveBase() {
  if (process.env.REGISTRY_VERSION_BASE) return process.env.REGISTRY_VERSION_BASE;
  for (const ref of ["origin/main", "main"]) {
    try {
      git(["rev-parse", "--verify", "--quiet", ref]);
      return ref;
    } catch {
      // try the next ref
    }
  }
  return "HEAD";
}

function changedPaths(base) {
  const lists = [
    git(["diff", "--name-only", `${base}...HEAD`]),
    git(["diff", "--name-only", "HEAD"]),
    git(["diff", "--name-only", "--cached"]),
    git(["ls-files", "--others", "--exclude-standard"]),
  ];
  return new Set(lists.flatMap((list) => list.split("\n").filter(Boolean)));
}

function registryAt(ref) {
  try {
    return JSON.parse(git(["show", `${ref}:editor/registry.json`]));
  } catch {
    return { items: [] };
  }
}

function main() {
  if (process.env.SKIP_REGISTRY_VERSION === "1") {
    console.log("registry version check skipped");
    return;
  }
  const base = resolveBase();
  const current = JSON.parse(readFileSync(path.join(root, "editor/registry.json"), "utf8"));
  const changelog = readFileSync(path.join(root, "CHANGELOG.md"), "utf8");
  const problems = versionProblems({
    items: current.items,
    baseItems: registryAt(base).items ?? [],
    changed: changedPaths(base),
    changelog,
  });
  if (problems.length > 0) {
    console.error(`registry versions vs ${base}:\n${problems.map((line) => `- ${line}`).join("\n")}`);
    console.error("Bump meta.version, add a CHANGELOG line, or set SKIP_REGISTRY_VERSION=1.");
    process.exit(1);
  }
  console.log(`registry versions match ${base}`);
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) main();
