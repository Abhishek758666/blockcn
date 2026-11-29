import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  ALL_ITEMS,
  ALL_ITEMS_GZIP_LIMIT_KB,
  GZIP_LIMIT_KB,
  mainChunkGzipKb,
  rewriteRegistryText,
} from "../../scripts/check-registry-install.mjs";
import { installedTiptap, tiptapVersionProblems } from "../../scripts/tiptap-alignment.mjs";

describe("registry install check", () => {
  it("rewrites production registry URLs onto the local server", () => {
    const text = '{"registryDependencies":["https://blockcn.dev/r/editor-core.json"]}';
    const rewritten = rewriteRegistryText(text, "http://127.0.0.1:9");
    expect(rewritten).toContain("http://127.0.0.1:9/editor-core.json");
    expect(rewritten).not.toContain("blockcn.dev");
  });

  it("measures the Vite index chunk and keeps the install limit at 392 KB", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "blockcn-chunk-"));
    const assets = path.join(dir, "assets");
    mkdirSync(assets);
    const source = "x".repeat(4000);
    writeFileSync(path.join(assets, "index-abc.js"), source);
    try {
      const kb = mainChunkGzipKb(assets);
      expect(kb).toBeCloseTo(gzipSync(Buffer.from(source)).length / 1024, 5);
      expect(GZIP_LIMIT_KB).toBe(392);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("installs every item, including the ones the first install check skipped", () => {
    for (const name of ["suggestions", "versions", "pages", "footnotes", "link-preview", "editor-vanilla", "comments"]) {
      expect(ALL_ITEMS).toContain(name);
    }
    expect(ALL_ITEMS).not.toContain("editor-ui");
    expect(ALL_ITEMS_GZIP_LIMIT_KB).toBeGreaterThan(GZIP_LIMIT_KB);
  });

  it("reports a nested @tiptap package that floated past the pinned version", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "blockcn-tiptap-"));
    const write = (rel: string, version: string) => {
      mkdirSync(path.join(dir, rel), { recursive: true });
      writeFileSync(path.join(dir, rel, "package.json"), JSON.stringify({ version }));
    };
    try {
      write("@tiptap/core", "3.29.0");
      write("@tiptap/y-tiptap", "3.0.9");
      write("@tiptap/react/node_modules/@tiptap/extension-floating-menu", "3.35.1");
      write("react", "19.0.0");
      const found = installedTiptap(dir);
      // @tiptap/react here is only a folder holding node_modules (no manifest), so it is not listed.
      expect(found.map((pkg) => pkg.name).sort()).toEqual(["@tiptap/core", "@tiptap/extension-floating-menu", "@tiptap/y-tiptap"]);
      const problems = tiptapVersionProblems(found);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain("@tiptap/extension-floating-menu@3.35.1");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
