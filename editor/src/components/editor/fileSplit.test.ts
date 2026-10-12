import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isLayoutRepairLeader } from "@/components/editor/addons/columnsRepair";
import { resolvePlaceholderStatus } from "@/components/editor/placeholderStatus";
import { UploadManager } from "@/components/editor/uploadManager";

const dir = dirname(fileURLToPath(import.meta.url));

function lines(name: string): number {
  return readFileSync(join(dir, name), "utf8").split("\n").length;
}

describe("S5: oversized files are split", () => {
  it("upload manager, placeholder status, and column repair are their own modules", () => {
    expect(typeof UploadManager).toBe("function");
    expect(typeof isLayoutRepairLeader).toBe("function");
    expect(
      resolvePlaceholderStatus(
        {},
        { task: undefined, clientId: null, now: 0, isUploaderActive: () => true },
      ).kind,
    ).toBe("none");
    expect(lines("mediaUpload.ts")).toBeLessThanOrEqual(500);
    expect(lines("uploadManager.ts")).toBeLessThanOrEqual(500);
    expect(lines("placeholderStatus.ts")).toBeLessThanOrEqual(500);
    expect(lines("addons/columns.tsx")).toBeLessThanOrEqual(500);
    expect(lines("addons/columnsRepair.ts")).toBeLessThanOrEqual(500);
  });
});
