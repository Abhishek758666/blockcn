import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const registry = JSON.parse(readFileSync(path.join(root, "editor/registry.json"), "utf8"));
const pagePath = path.join(root, "docs/content/docs/registry.mdx");
function escapeProse(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll("{", "&#123;").replaceAll("}", "&#125;");
}

/** Inline code keeps `{` and `<`. Prose escapes them so MDX does not treat them as expressions or JSX. */
function escapeMdx(text) {
  return text
    .split(/(`[^`]*`)/g)
    .map((part, index) => (index % 2 === 1 ? part : escapeProse(part)))
    .join("");
}

function install(name) {
  return `npx shadcn@latest add @blockcn/${name}`;
}

const rows = registry.items.map((item) => {
  const version = item.meta?.version ?? "";
  return `| \`${item.name}\` | ${version} | \`${install(item.name)}\` |`;
});

const sections = registry.items.flatMap((item) => [
  `### ${item.name}`,
  "",
  escapeMdx(item.description ?? ""),
  "",
  "```npm",
  install(item.name),
  "```",
  "",
]);

const page = `---
title: Registry
description: First-party registry items and the command that installs each one.
icon: Library
---

Each row is one item in \`editor/registry.json\`. The command copies that item and the items it lists as registry dependencies. This page is generated from the registry. \`pnpm --dir editor typecheck\` fails when the two drift.

The commands use the \`@blockcn\` namespace. Register it once in \`components.json\`:

<RegistryConfig />

One command installs the editor and every add-on:

\`\`\`npm
npx shadcn@latest add @blockcn/all
\`\`\`

\`editor-vanilla\`, the editor for a page without React, is not included.

| Item | Version | Install |
| --- | --- | --- |
${rows.join("\n")}

## What each item is

${sections.join("\n")}`;

if (process.argv.includes("--write")) {
  writeFileSync(pagePath, page);
  console.log(`wrote ${path.relative(root, pagePath)}`);
} else if (readFileSync(pagePath, "utf8") !== page) {
  console.error("docs/content/docs/registry.mdx does not match editor/registry.json. Run: node scripts/check-registry-index.mjs --write");
  process.exit(1);
} else {
  console.log("registry index matches editor/registry.json");
}
