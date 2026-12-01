import { expect, test, type Page } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

async function paragraphs(page: Page, values: string[]) {
  await emptyDocument(page);
  await editor(page).locator("p").first().click();
  for (const [index, value] of values.entries()) {
    if (index > 0) await page.keyboard.press("Enter");
    await page.keyboard.type(value);
  }
}

type Target = ReturnType<Page["locator"]>;

/** Picks up `source` by its block handle and moves the pointer to (x, y) with real pointer moves. */
async function pickUp(page: Page, source: Target, x: number, y: number) {
  await source.hover();
  const handle = page.locator(".drag-handle");
  await expect(handle).toHaveCSS("opacity", "1");
  // The handle moves to the hovered block after a moment; wait until it sits beside this one.
  const block = (await source.boundingBox())!;
  await expect
    .poll(async () => {
      const box = await handle.boundingBox();
      return box != null && Math.abs(box.y + box.height / 2 - (block.y + block.height / 2)) < 8 && box.x < block.x;
    })
    .toBe(true);
  const from = (await handle.boundingBox())!;
  // The grip is the handle's end half ("+" is the start half). Its middle stays clear of a
  // column divider, which would hand the handle to the block in the column before.
  await page.mouse.move(from.x + from.width - 12, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 12 });
  await page.mouse.move(x, y + 1);
}

/** Drags `source`'s block handle onto the end (or start) edge of `target`. */
async function dragBeside(page: Page, source: Target, target: Target, side: "end" | "start", checkIndicator = false) {
  const box = (await target.boundingBox())!;
  const x = side === "end" ? box.x + box.width - 12 : box.x + 12;
  const y = box.y + box.height / 2;
  await pickUp(page, source, x, y);
  if (checkIndicator) await expect(page.locator(".columns-drop-indicator")).toBeVisible();
  await page.mouse.up();
}

test("dragging a block to another block's end edge puts them in columns", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await paragraphs(page, ["Alpha", "Beta", "Gamma"]);
  const p = (text: string) => editor(page).locator("p", { hasText: text });
  await dragBeside(page, p("Gamma"), p("Alpha"), "end", true);
  const row = editor(page).locator(".node-columns");
  await expect(row).toHaveCount(1);
  await expect(row.locator(".node-column")).toHaveCount(2);
  await expect(row.locator(".node-column").nth(0)).toHaveText("Alpha");
  await expect(row.locator(".node-column").nth(1)).toHaveText("Gamma");
  await expect(page.locator(".columns-drop-indicator")).toHaveCount(0);

  // Beside a column: a third column.
  await dragBeside(page, p("Beta"), p("Gamma"), "end", true);
  await expect(row.locator(".node-column")).toHaveCount(3);
  await expect(row.locator(".node-column").nth(2)).toHaveText("Beta");

  // One undo puts Beta back as its own block.
  await page.keyboard.press("ControlOrMeta+z");
  await expect(row.locator(".node-column")).toHaveCount(2);
  await expect(p("Beta")).toHaveCount(1);
});

test("dragging a column's last block out removes the column and unwraps the row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await paragraphs(page, ["Alpha", "Beta", "Gamma"]);
  const p = (text: string) => editor(page).locator("p", { hasText: text });
  await dragBeside(page, p("Gamma"), p("Alpha"), "end");
  await expect(editor(page).locator(".node-column")).toHaveCount(2);
  await page.waitForTimeout(100);
  // An ordinary drop of Gamma below Beta, away from the side zones. Pass over Beta
  // first, as a pointer does: the handle follows the block under the pointer.
  await p("Beta").hover();
  const beta = (await p("Beta").boundingBox())!;
  await pickUp(page, p("Gamma"), beta.x + beta.width / 2, beta.y + beta.height - 3);
  await expect(page.locator(".columns-drop-indicator")).toHaveCount(0);
  await page.mouse.up();
  await expect(editor(page).locator(".node-columns")).toHaveCount(0);
  await expect(editor(page).locator("p")).toHaveText(["Alpha", "Beta", "Gamma"]);
});

test("Backspace in an empty column removes it", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).locator("p").first().click();
  await page.keyboard.type("/3col");
  await expect(page.locator('[data-slot="slash-menu"]')).toBeVisible();
  await page.keyboard.press("Enter");
  const cols = editor(page).locator(".node-column");
  await expect(cols).toHaveCount(3);
  await cols.nth(0).locator("p").click();
  await page.keyboard.type("Left");
  await cols.nth(2).locator("p").click();
  // A key pressed in the same instant as the click is handled before the click's selection
  // settles (ProseMirror, not the columns code). Pause as a person would.
  await page.waitForTimeout(200);
  await page.keyboard.press("Backspace");
  await expect(cols).toHaveCount(2);
  await page.keyboard.type("!");
  // The caret went to the end of the column before it.
  await expect(cols.nth(1)).toHaveText("!");
  await cols.nth(1).locator("p").click();
  await page.keyboard.press("End");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(editor(page).locator(".node-columns")).toHaveCount(0);
  await expect(editor(page).locator("p").first()).toHaveText("Left");
});

test("columns sit side by side where there is room", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const columns = editor(page).locator(".node-column");
  await expect(columns).toHaveCount(2);
  const [left, right] = [(await columns.nth(0).boundingBox())!, (await columns.nth(1).boundingBox())!];
  expect(Math.abs(left.y - right.y)).toBeLessThan(2);
  expect(right.x).toBeGreaterThan(left.x);
});
