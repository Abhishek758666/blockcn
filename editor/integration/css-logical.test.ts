// @vitest-environment node
// Vitest stubs CSS imports (even ?raw), so read the files from disk.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../src/components/editor");
const FILES = ["editor.css", "collaboration/collaboration.css", "ai/ai.css", "../../editor-vanilla/vanilla.css"];

describe("P3: editor CSS is direction-agnostic", () => {
  it.each(FILES)("%s uses logical properties for start/end layout", (file) => {
    const css = readFileSync(path.join(root, file), "utf8");
    const physical = /(?:padding|margin|border)-(?:left|right)\s*:|float:\s*(?:left|right)|text-align:\s*(?:left|right)|^\s*(?:left|right)\s*:/;
    // Rules that must stay physical say so in a comment ("physical:") just above.
    const lines = css.split("\n");
    const offenders = lines
      .map((line, index) => ({ line: line.trim(), index }))
      .filter(({ line }) => physical.test(line))
      .filter(({ index }) => !/physical:/.test(lines.slice(Math.max(0, index - 6), index + 1).join("\n")));
    expect(offenders.map(({ line, index }) => `${index + 1}: ${line}`)).toEqual([]);
  });

  it("editor chrome has a visible :focus-visible ring", () => {
    const css = readFileSync(path.join(root, "editor.css"), "utf8");
    expect(css).toMatch(/\[data-editor-frame\][^{]*:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--ring\)/);
  });
});
