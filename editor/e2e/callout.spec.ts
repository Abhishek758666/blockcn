import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("a callout can be turned into a warning", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).locator("p").click();
  await page.keyboard.type("/callout");
  await page.keyboard.press("Enter");
  const block = editor(page).locator(".callout");
  await expect(block).toBeVisible();
  // Types are the presets in the icon menu.
  await block.getByRole("button", { name: "Callout icon" }).click();
  await page.getByRole("listbox", { name: "Presets" }).getByRole("option", { name: "Warning" }).click();
  await expect(block).toHaveAttribute("data-type", "warning");
});
