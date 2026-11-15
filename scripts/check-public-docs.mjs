import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const ts = createRequire(path.join(root, "editor/package.json"))("typescript");

const indexPath = path.join(root, "editor/src/index.ts");
const pagePath = path.join(root, "docs/content/docs/public-api.mdx");

/** Registry items a public export may name in `@category`. `editor-ui` has no entry-point export. */
export const CATEGORIES = [
  "editor-core",
  "editor-shell",
  "editor-vanilla",
  "media-blocks",
  "excalidraw-block",
  "table-toolbar",
  "export-menu",
  "ai-menu",
  "columns",
  "math",
  "mentions",
  "toc",
  "comments",
  "versions",
  "suggestions",
  "link-preview",
  "footnotes",
  "pages",
];

function commentText(node) {
  const [comment] = ts.getJSDocCommentsAndTags(node).filter(ts.isJSDoc);
  if (!comment) return "";
  return comment.getText();
}

function parseDoc(raw) {
  const body = raw
    .replace(/^\/\*\*?/, "")
    .replace(/\*\/$/, "")
    .split("\n")
    .map((line) => line.replace(/^\s*\*\s?/, "").trim())
    .filter((line) => line.length > 0)
    .join(" ");
  const category = body.match(/@category\s+(\S+)/)?.[1] ?? "";
  const summary = body.replace(/@category\s+\S+/, "").replace(/\s+/g, " ").trim();
  return { summary, category };
}

/** Every named export of `editor/src/index.ts`, in source order. */
export function publicExports(file = indexPath) {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const exports = [];
  source.forEachChild((node) => {
    if (!ts.isExportDeclaration(node) || !node.exportClause || !ts.isNamedExports(node.exportClause)) return;
    for (const element of node.exportClause.elements) {
      const doc = parseDoc(commentText(element));
      exports.push({ name: element.name.text, ...doc });
    }
  });
  return exports;
}

/** Names that have no summary, or a `@category` outside the registry list. */
export function docProblems(exports = publicExports()) {
  return exports.flatMap((item) => {
    const problems = [];
    if (!item.summary) problems.push(`${item.name} has no TSDoc summary`);
    if (!CATEGORIES.includes(item.category)) problems.push(`${item.name} has no registry @category`);
    return problems;
  });
}

/** Reference page grouped by registry item. */
export function renderPublicApi(exports = publicExports()) {
  const groups = new Map(CATEGORIES.map((name) => [name, []]));
  for (const item of exports) {
    if (!groups.has(item.category)) continue;
    groups.get(item.category).push(item);
  }
  const sections = [...groups.entries()]
    .filter(([, items]) => items.length > 0)
    .map(([name, items]) => {
      const rows = items.map((item) => `| \`${item.name}\` | ${item.summary.replaceAll("|", "\\|")} |`).join("\n");
      return `## ${name}\n\n| Export | Summary |\n| --- | --- |\n${rows}`;
    })
    .join("\n\n");
  return `---
title: Public API
description: Every export of the editor entry, grouped by registry item.
icon: BookOpen
---

Generated from the TSDoc on \`editor/src/index.ts\`. \`scripts/check-public-docs.mjs\` fails when an export has no summary or no \`@category\`, and when this page is out of date. The longer guide is [API reference](/docs/api-reference).

${sections}
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = docProblems();
  const page = renderPublicApi();
  const current = readFileSync(pagePath, "utf8");
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  if (current !== page) {
    console.error("docs/content/docs/public-api.mdx is out of date. Rewrite it from scripts/check-public-docs.mjs.");
    process.exit(1);
  }
  console.log(`public API docs match (${publicExports().length} exports)`);
}
