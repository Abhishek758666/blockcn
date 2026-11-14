import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("sorts a column from the toolbar and undoes it", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).locator("p").click();
  await page.keyboard.type("/table");
  await page.keyboard.press("Enter");
  const cells = editor(page).locator("td, th");
  await cells.nth(1).click();
  await page.keyboard.type("Qty");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.type("10");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.type("2");
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Sort ascending" }).click();
  await expect(cells.nth(1)).toHaveText("Qty");
  await expect(cells.nth(4)).toHaveText("2");
  await expect(cells.nth(7)).toHaveText("10");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(cells.nth(4)).toHaveText("10");
});

test("the header cell sticks while the table scrolls", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).locator("p").click();
  await page.keyboard.type("/table");
  await page.keyboard.press("Enter");
  const header = editor(page).locator("th").first();
  await expect(header).toHaveCSS("position", "sticky");
});
