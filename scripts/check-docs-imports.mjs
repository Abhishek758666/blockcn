/**
 * Fails when a docs code sample imports an `@/…` module that no registry item ships,
 * so a page cannot teach an import that `shadcn add` never delivers.
 * Paths the reader owns (their shadcn `components/ui`, `lib/utils`, and files the
 * page asks them to create) are listed in USER_FILES.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docsDir = path.join(root, "docs/content/docs");

const USER_FILES = new Set(["lib/utils", "components/block-editor", "lib/auth"]);

export function shippedModules(registry) {
  const modules = new Set();
  for (const item of registry.items) {
    for (const file of item.files) {
      const target = (file.target ?? file.path).replace(/^src\//, "").replace(/\.(tsx?|css)$/, "");
      modules.add(target);
      if (target.endsWith("/index")) modules.add(target.slice(0, -"/index".length));
    }
  }
  return modules;
}

export function docsImportProblems(pages, modules) {
  const problems = [];
  for (const { file, text } of pages) {
    for (const match of text.matchAll(/from\s+["']@\/([^"']+)["']/g)) {
      const spec = match[1];
      if (USER_FILES.has(spec) || spec.startsWith("components/ui/")) continue;
      if (!modules.has(spec)) problems.push(`${file}: imports "@/${spec}", which no registry item ships`);
    }
  }
  return problems;
}

function mdxFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return mdxFiles(full);
    return entry.name.endsWith(".mdx") ? [full] : [];
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const registry = JSON.parse(readFileSync(path.join(root, "editor/registry.json"), "utf8"));
  const pages = mdxFiles(docsDir).map((file) => ({
    file: path.relative(root, file),
    text: readFileSync(file, "utf8"),
  }));
  const problems = docsImportProblems(pages, shippedModules(registry));
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(`docs imports OK (${pages.length} pages)`);
}
