import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("main chunk", () => {
  it("stays at or under 390 KB gzipped", () => {
    const editor = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const output = execFileSync("node", ["scripts/check-main-chunk.mjs"], {
      cwd: editor,
      encoding: "utf8",
    });
    expect(output).toMatch(/main chunk [\d.]+ KB gzipped/);
  }, 60_000);
});
