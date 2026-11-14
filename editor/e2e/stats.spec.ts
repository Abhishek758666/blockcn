import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("the footer counts words as you type", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).click();
  await page.keyboard.type("Hello world");
  const stats = page.locator("[data-blockcn-stats]");
  await expect(stats).toContainText("2 words");
  await expect(stats).toContainText("11 characters");
});
