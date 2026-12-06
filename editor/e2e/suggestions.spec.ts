import { expect, test } from "@playwright/test";
import { editor } from "./helpers";

test("suggest an edit and accept it", async ({ page }) => {
  await page.goto("/");
  const surface = editor(page);
  await expect(surface).toContainText(/Welcome to blockcn/i);
  await page.getByRole("button", { name: /^Editing mode:/ }).click();
  await page.getByRole("menuitemradio", { name: "Suggesting" }).click();
  // Type only once the mode is on and the caret is in the heading, or the text is not tracked.
  await expect(page.getByRole("button", { name: "Editing mode: Suggesting" })).toBeVisible();
  await surface.locator("h1").first().click();
  await expect(surface).toBeFocused();
  await page.keyboard.type("Quill");
  await expect(surface.locator("h1").first().locator("ins")).toHaveText("Quill");
  await page.getByRole("tab", { name: "Suggestions" }).click();
  await page.locator("[data-blockcn-suggestions]").getByRole("button", { name: "Accept", exact: true }).click();
  await expect(surface).toContainText("Quill");
  await expect(surface.locator("ins")).toHaveCount(0);
});
