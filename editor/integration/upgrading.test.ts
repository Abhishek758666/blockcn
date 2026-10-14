import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");
const changelog = readFileSync(path.join(root, "CHANGELOG.md"), "utf8");
const upgrading = readFileSync(path.join(root, "docs/content/docs/upgrading.mdx"), "utf8");

function breakingSections(markdown: string) {
  const start = markdown.indexOf("\n### Breaking\n");
  expect(start).toBeGreaterThan(-1);
  const body = markdown.slice(start);
  const end = body.slice(1).search(/\n### [^#]/);
  const breaking = end === -1 ? body : body.slice(0, end + 1);
  return breaking
    .split(/\n(?=#### )/)
    .filter((section) => section.startsWith("#### ") || section.includes("\n#### "));
}

describe("upgrading notes", () => {
  it("links every Breaking changelog entry to a section in upgrading.mdx", () => {
    const sections = breakingSections(changelog);
    expect(sections.length).toBeGreaterThan(0);
    const missing: string[] = [];
    for (const section of sections) {
      const title = section.match(/^#### (.+)/)?.[1] ?? section.slice(0, 80);
      const ids = [...section.matchAll(/\]\(\/docs\/upgrading#([a-z0-9-]+)\)/g)].map((match) => match[1]);
      if (ids.length === 0) {
        missing.push(`${title} has no /docs/upgrading link`);
        continue;
      }
      for (const id of ids) {
        if (!upgrading.includes(`id="${id}"`)) missing.push(`${title} links to #${id}, which upgrading.mdx does not define`);
      }
    }
    expect(missing).toEqual([]);
  });
});
