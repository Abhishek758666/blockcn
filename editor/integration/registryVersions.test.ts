import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { stampContent, stampRegistry, versionedRegistryDependencies } from "../../scripts/stamp-registry.mjs";
import { versionProblems } from "../../scripts/check-registry-versions.mjs";

describe("registry versions", () => {
  it("stamps a header once and leaves use client first", () => {
    const source = '"use client"\nexport const Button = () => null;\n';
    const once = stampContent(source, "editor-ui", "0.1.0", "src/components/ui/button.tsx");
    expect(once.startsWith('"use client"\n// blockcn editor-ui@0.1.0\n')).toBe(true);
    expect(stampContent(once, "editor-ui", "0.1.0", "src/components/ui/button.tsx")).toBe(once);
    expect(stampContent(once, "editor-ui", "0.2.0", "src/components/ui/button.tsx")).toContain(
      "// blockcn editor-ui@0.2.0\n",
    );
    expect(stampContent(".a {}\n", "editor-shell", "0.1.0", "src/components/editor/editor.css")).toBe(
      "/* blockcn editor-shell@0.1.0 */\n.a {}\n",
    );
  });

  it("pins registry dependencies to each item's version", () => {
    expect(
      versionedRegistryDependencies(["https://blockycn.vercel.app/r/editor-core.json"], { "editor-core": "0.1.0" }),
    ).toEqual(["https://blockycn.vercel.app/r/v0.1.0/editor-core.json"]);
  });

  it("writes the stamp into built JSON and a versioned copy", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "blockcn-stamp-"));
    const item = {
      name: "math",
      meta: { version: "0.1.0" },
      registryDependencies: ["https://blockycn.vercel.app/r/editor-core.json"],
      files: [{ path: "src/components/editor/addons/math.ts", content: "export const math = 1;\n" }],
    };
    writeFileSync(path.join(dir, "editor-core.json"), JSON.stringify({ name: "editor-core", meta: { version: "0.1.0" }, files: [] }));
    writeFileSync(path.join(dir, "math.json"), JSON.stringify(item));
    try {
      expect(stampRegistry(dir).sort()).toEqual(["editor-core@0.1.0", "math@0.1.0"]);
      const latest = JSON.parse(readFileSync(path.join(dir, "math.json"), "utf8"));
      expect(latest.files[0].content.startsWith("// blockcn math@0.1.0\n")).toBe(true);
      expect(latest.registryDependencies[0]).toBe("https://blockycn.vercel.app/r/editor-core.json");
      const pinned = JSON.parse(readFileSync(path.join(dir, "v0.1.0/math.json"), "utf8"));
      expect(pinned.registryDependencies[0]).toBe("https://blockycn.vercel.app/r/v0.1.0/editor-core.json");
      expect(stampRegistry(dir).sort()).toEqual(["editor-core@0.1.0", "math@0.1.0"]);
      const again = JSON.parse(readFileSync(path.join(dir, "math.json"), "utf8"));
      expect(again.files[0].content).toBe(latest.files[0].content);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("requires a version bump and a changelog line when item files change", () => {
    const items = [{ name: "math", meta: { version: "0.1.0" }, files: [{ path: "src/components/editor/addons/math.ts" }] }];
    const changed = new Set(["editor/src/components/editor/addons/math.ts"]);
    expect(
      versionProblems({ items, baseItems: items, changed, changelog: "" }),
    ).toEqual([
      "math files changed but meta.version is still 0.1.0",
      'CHANGELOG.md is missing "math 0.1.0"',
    ]);
    const bumped = [{ ...items[0], meta: { version: "0.2.0" } }];
    expect(versionProblems({ items: bumped, baseItems: items, changed, changelog: "math 0.2.0: lazy KaTeX." })).toEqual(
      [],
    );
  });
});
