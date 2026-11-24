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

test("the table is full width and its controls add no scrollbars", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).locator("p").click();
  await page.keyboard.type("/table");
  await page.keyboard.press("Enter");
  await editor(page).locator("td").first().hover();
  const scroller = editor(page).locator(".table-scroll");
  const overflow = await scroller.evaluate((node) => ({
    x: node.scrollWidth - node.clientWidth,
    y: node.scrollHeight - node.clientHeight,
  }));
  expect(overflow).toEqual({ x: 0, y: 0 });
  // Full width: the table lines up with the text column, and the add-column bar sits past its end.
  const table = await editor(page).locator("table").boundingBox();
  const column = await editor(page).boundingBox();
  const add = await page.getByRole("button", { name: "Add column after" }).boundingBox();
  expect(Math.abs(table!.width - column!.width)).toBeLessThan(2);
  expect(add!.x).toBeGreaterThanOrEqual(table!.x + table!.width);
  await expect(editor(page).locator("th").first()).toHaveCSS("position", "relative");
});

test("adds a row and a column from the bars at the table's edges", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).locator("p").click();
  await page.keyboard.type("/table");
  await page.keyboard.press("Enter");
  const table = editor(page).locator("table");
  await table.hover();
  await page.getByRole("button", { name: "Add row below" }).click();
  await expect(table.locator("tr")).toHaveCount(4);
  await page.getByRole("button", { name: "Add column after" }).click();
  await expect(table.locator("tr").first().locator("th, td")).toHaveCount(4);
});
