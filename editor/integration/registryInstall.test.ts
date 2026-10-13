import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { GZIP_LIMIT_KB, mainChunkGzipKb, rewriteRegistryText } from "../../scripts/check-registry-install.mjs";

describe("registry install check", () => {
  it("rewrites production registry URLs onto the local server", () => {
    const text = '{"registryDependencies":["https://blockycn.vercel.app/r/editor-core.json"]}';
    const rewritten = rewriteRegistryText(text, "http://127.0.0.1:9");
    expect(rewritten).toContain("http://127.0.0.1:9/editor-core.json");
    expect(rewritten).not.toContain("blockycn.vercel.app");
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
});
