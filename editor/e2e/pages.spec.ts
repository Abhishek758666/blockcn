import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("[[ inserts a page and opens it", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("[[Wel");
  await page.getByRole("option", { name: "Welcome" }).click();
  const chip = editor(page).locator("[data-page-mention] button");
  await expect(chip).toContainText("Welcome");
  await chip.click();
  await expect(page).toHaveURL(/#page-welcome$/);
});

test("a new [[ title can be created", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("[[Field notes");
  await page.getByRole("option", { name: "Create" }).click();
  await expect(editor(page).locator("[data-page-mention]")).toContainText("Field notes");
});
