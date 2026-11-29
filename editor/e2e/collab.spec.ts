import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { COLLAB_SECRET } from "../playwright.config";
import { PNG, dropFile, editor } from "./helpers";

test("collaboration: seeded once, edits sync, read-only can't edit or resize columns", async ({ browser }) => {
  const room = `e2e-${Date.now()}`;
  const [a, b] = await Promise.all([browser.newContext(), browser.newContext()]);
  const [pageA, pageB] = await Promise.all([a.newPage(), b.newPage()]);
  // Both open the brand-new room at the same time.
  await Promise.all([pageA.goto(`/?room=${room}`), pageB.goto(`/?room=${room}`)]);
  for (const page of [pageA, pageB]) {
    await expect(editor(page).locator("h1", { hasText: "Welcome to blockcn" })).toHaveCount(1);
  }
  await pageA.waitForTimeout(500);
  for (const page of [pageA, pageB]) {
    await expect(editor(page).locator("h1", { hasText: "Welcome to blockcn" })).toHaveCount(1);
  }

  await editor(pageA).locator("h1").first().click();
  await expect(editor(pageB).locator(".collaboration-carets__caret")).toBeVisible();
  await pageA.keyboard.press("End");
  await pageA.keyboard.type(" (edited by A)");
  // Remote carets render their user's name inside the text, so match the start.
  await expect(editor(pageB).locator("h1").first()).toHaveText(/^Welcome to blockcn \(edited by A\)/i);
  const follow = pageB.getByRole("button", { name: /^Follow / });
  await follow.click();
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await pageB.keyboard.press("Escape");
  await expect(follow).toHaveAttribute("aria-pressed", "false");

  const token = execFileSync(
    "pnpm",
    ["exec", "tsx", "src/collab-token.ts", "--room", room, "--permission", "read"],
    {
      cwd: path.resolve(import.meta.dirname, "../../server"),
      env: { ...process.env, COLLAB_SECRET },
      encoding: "utf8",
    },
  )
    .trim()
    .split("\n")
    .pop()!;
  const reader = await (await browser.newContext()).newPage();
  await reader.goto(`/?room=${room}&token=${token}`);
  // The presence badge (the demo bar also has a "Read-only" toggle, which may render too).
  await expect(reader.getByTitle("You can view this document but not edit it")).toBeVisible();
  await expect(editor(reader)).toHaveAttribute("contenteditable", "false");
  await expect(editor(reader).locator(".columns")).toHaveCount(1);
  await expect(reader.locator(".column-resize")).toHaveCount(0);
  // The token is gone from the address bar.
  expect(reader.url()).not.toContain("token=");
  // And the reader still receives edits.
  await pageA.keyboard.type("!");
  await expect(editor(reader).locator("h1").first()).toHaveText(/^Welcome to blockcn \(edited by A\)!/i);

  await dropFile(pageA, "dot.png", "image/png", PNG);
  const uploaded = /localhost:8011\/uploads\/[0-9a-f-]+\.png$/;
  // A remote caret is also an img, so match the uploaded file.
  const image = (page: Page) => editor(page).locator('img[src*="/uploads/"]');
  await expect(image(pageA)).toHaveAttribute("src", uploaded);
  await expect(image(pageB)).toHaveAttribute("src", uploaded);
  await expect(image(reader)).toHaveAttribute("src", uploaded);
});
