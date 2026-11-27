import { expect, test, type Page } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

async function insertTable(page: Page) {
  await editor(page).locator("p").click();
  await page.keyboard.type("/table");
  await page.keyboard.press("Enter");
  return editor(page).locator("td, th");
}

test("a row grip's menu inserts, colours, and deletes rows", async ({ page }) => {
  await emptyDocument(page);
  const cells = await insertTable(page);
  await cells.nth(3).click();
  await page.keyboard.type("Apples");
  const rows = editor(page).locator("tr");
  await cells.nth(3).hover();
  await page.getByRole("button", { name: "Row options" }).click();
  const menu = page.getByRole("menu", { name: "Row options" });
  await expect(menu).toBeVisible();
  // A whole-row selection shows the grip's menu, not the formatting toolbar.
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toBeHidden();
  await menu.getByRole("menuitem", { name: "Insert above" }).click();
  await expect(rows).toHaveCount(4);
  await expect(cells.nth(6)).toHaveText("Apples");

  await cells.nth(6).hover();
  await page.getByRole("button", { name: "Row options" }).click();
  await page.getByRole("menuitem", { name: "Color" }).hover();
  await page.getByRole("menuitem", { name: "Green" }).last().click();
  await expect(cells.nth(6)).toHaveCSS("background-color", "rgb(237, 243, 236)");
  await expect(cells.nth(3)).not.toHaveCSS("background-color", "rgb(237, 243, 236)");

  await cells.nth(6).hover();
  await page.getByRole("button", { name: "Row options" }).click();
  await page.getByRole("menuitem", { name: "Delete row" }).click();
  await expect(rows).toHaveCount(3);
  await expect(editor(page)).not.toContainText("Apples");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(cells.nth(6)).toHaveText("Apples");
});

test("dragging a column grip reorders the column, in one undo step", async ({ page }) => {
  await emptyDocument(page);
  const cells = await insertTable(page);
  await cells.nth(0).click();
  await page.keyboard.type("A");
  await page.keyboard.press("Tab");
  await page.keyboard.type("B");
  await page.keyboard.press("Tab");
  await page.keyboard.type("C");
  await expect(editor(page).locator("th")).toHaveText(["A", "B", "C"]);
  await page.mouse.move(0, 0);
  await cells.nth(2).hover();
  const grip = (await page.getByRole("button", { name: "Column options" }).boundingBox())!;
  const first = (await cells.nth(0).boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + 8, grip.y + grip.height / 2, { steps: 8 });
  await expect(editor(page).locator(".table-drop-line")).toBeVisible();
  await page.mouse.up();
  await expect(editor(page).locator("th")).toHaveText(["C", "A", "B"]);
  await expect(page.getByRole("menu")).toBeHidden();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor(page).locator("th")).toHaveText(["A", "B", "C"]);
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
  // The add-column bar spans the table's height, no more.
  expect(Math.abs(add!.y - table!.y)).toBeLessThan(1);
  expect(Math.abs(add!.height - table!.height)).toBeLessThan(1);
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
