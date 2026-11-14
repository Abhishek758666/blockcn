import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("a callout can be turned into a warning", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).locator("p").click();
  await page.keyboard.type("/callout");
  await page.keyboard.press("Enter");
  const block = editor(page).locator(".callout");
  await expect(block).toBeVisible();
  await page.getByRole("combobox", { name: "Callout type" }).selectOption("warning");
  await expect(block).toHaveAttribute("data-type", "warning");
});
