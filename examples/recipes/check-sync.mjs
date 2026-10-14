import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const recipes = path.join(root, "examples/recipes");
const docs = path.join(root, "docs/content/docs/recipes");
let failed = false;

for (const file of readdirSync(recipes)) {
  if (!/\.tsx?$/.test(file) || file === "css.d.ts") continue;
  const name = file.replace(/\.tsx?$/, "");
  const source = readFileSync(path.join(recipes, file), "utf8").trimEnd();
  const pagePath = path.join(docs, `${name}.mdx`);
  const page = readFileSync(pagePath, "utf8");
  const fence = page.match(/```(?:ts|tsx)\n([\s\S]*?)```/);
  if (!fence || fence[1].trimEnd() !== source) {
    console.error(`${name}: docs fence does not match examples/recipes/${file}`);
    failed = true;
  }
}

if (failed) process.exit(1);
console.log("recipe samples match the docs");
