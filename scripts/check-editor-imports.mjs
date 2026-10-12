#!/usr/bin/env node
// Guards the import layout that lets landing (and registry installs) use the
// editor sources without per-file alias mappings:
// 1. landing/tsconfig.json maps nothing into ../editor/src except "@blockcn/editor".
// 2. Shared editor sources import each other relatively; the only "@/" import
//    left is "@/lib/utils", which every shadcn project provides.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];

const tsconfig = readFileSync(path.join(root, "landing/tsconfig.json"), "utf8");
const paths = JSON.parse(tsconfig).compilerOptions?.paths ?? {};
for (const [alias, targets] of Object.entries(paths)) {
  if (alias === "@blockcn/editor") continue;
  if (targets.some((target) => target.includes("editor/src"))) {
    problems.push(`landing/tsconfig.json maps "${alias}" into the editor. Import editor-internal files relatively instead.`);
  }
}

const shared = ["components/editor", "editor-core", "lib"].map((dir) => path.join(root, "editor/src", dir));
const files = [path.join(root, "editor/src/index.ts")];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(full);
  }
};
shared.forEach(walk);
const ALLOWED = new Set(["@/lib/utils"]);
for (const file of files) {
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["'](@\/[^"'?]+)/g)) {
    if (!ALLOWED.has(match[1])) problems.push(`${path.relative(root, file)} imports "${match[1]}"; use a relative path.`);
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`Editor imports OK (${files.length} files, landing tsconfig clean).`);
