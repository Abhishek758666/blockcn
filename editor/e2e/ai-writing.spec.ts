import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("autocomplete ghost text is accepted with Tab and dismissed with Escape", async ({ page }) => {
  await page.route("**/api/ai", (route) =>
    route.fulfill({
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
      },
      body: " world",
    }),
  );
  await emptyDocument(page, "/?autocomplete=1");
  await editor(page).locator("p").click();
  await page.keyboard.type("Hello");
  await expect(page.locator(".ai-ghost")).toHaveText(" world");
  await page.keyboard.press("Tab");
  await expect(page.locator(".ai-ghost")).toHaveCount(0);
  await expect(editor(page).locator("p").first()).toHaveText("Hello world");
  await page.keyboard.type("!");
  await expect(page.locator(".ai-ghost")).toHaveText(" world");
  await page.keyboard.press("Escape");
  await expect(page.locator(".ai-ghost")).toHaveCount(0);
  await expect(editor(page).locator("p").first()).toHaveText("Hello world!");
});
