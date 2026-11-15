import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const page = readFileSync(path.join(root, "docs/content/docs/publishing.mdx"), "utf8");
const expected = [
  "templates/addon/src/node.ts",
  "templates/addon/src/addon.tsx",
  "templates/addon/src/usage.tsx",
  "templates/addon/src/addon.test.tsx",
  "templates/addon/registry.json",
];
const seen = [];
let failed = false;

for (const match of page.matchAll(/Source: `([^`]+)`\n\n```[a-z]*\n([\s\S]*?)```/g)) {
  seen.push(match[1]);
  const source = readFileSync(path.join(root, match[1]), "utf8").trimEnd();
  if (match[2].trimEnd() !== source) {
    console.error(`${match[1]}: publishing page fence does not match the file`);
    failed = true;
  }
}

if (seen.join("\n") !== expected.join("\n")) {
  console.error(`publishing page sources:\n${seen.join("\n")}\nexpected:\n${expected.join("\n")}`);
  failed = true;
}

if (failed) process.exit(1);
console.log("add-on template matches the publishing page");
