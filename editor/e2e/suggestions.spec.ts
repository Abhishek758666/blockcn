import { expect, test } from "@playwright/test";
import { editor } from "./helpers";

test("suggest an edit and accept it", async ({ page }) => {
  await page.goto("/");
  const surface = editor(page);
  await expect(surface).toContainText(/Welcome to blockcn/i);
  await page.getByRole("button", { name: "Suggesting" }).click();
  await surface.locator("h1").first().click();
  await page.keyboard.type("Quill");
  await expect(surface.locator("h1").first().locator("ins")).toHaveText("Quill");
  await page.locator("[data-blockcn-suggestions]").getByRole("button", { name: "Accept", exact: true }).click();
  await expect(surface).toContainText("Quill");
  await expect(surface.locator("ins")).toHaveCount(0);
});
