import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { katexJsGzipSizes } from "./katexChunks.mjs";

const limitKb = 400;
const editor = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = mkdtempSync(path.join(tmpdir(), "blockcn-bundle-"));

try {
  const env = { ...process.env, NODE_ENV: "production" };
  delete env.VITEST;
  delete env.VITEST_POOL_ID;
  const output = execFileSync(
    "pnpm",
    ["exec", "vite", "build", "--outDir", outDir, "--emptyOutDir"],
    { cwd: editor, encoding: "utf8", env },
  );
  const match = /\/index-[A-Za-z0-9_-]+\.js\s+[\d,.]+\s+kB\s+│\s+gzip:\s+([\d.]+)\s+kB/.exec(output);
  if (!match) {
    console.error(output);
    throw new Error("could not read the main chunk size from the vite build");
  }
  const kb = Number(match[1]);
  console.log(`main chunk ${kb} KB gzipped (limit ${limitKb})`);
  if (kb > limitKb) {
    console.error(`main chunk is ${kb} KB gzipped, above ${limitKb} KB`);
    process.exit(1);
  }
  const katex = katexJsGzipSizes(output);
  console.log(`katex chunks ${katex.length}: ${katex.map((size) => `${size} KB gzip`).join(", ") || "none"}`);
  if (katex.length !== 1) {
    console.error(`expected one katex JS chunk, found ${katex.length}`);
    process.exit(1);
  }
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
