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

test("dropping near a block edge reorders blocks with a horizontal line and no columns", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await paragraphs(page, ["Alpha", "Beta", "Gamma"]);
  const blocks = editor(page).locator("p");
  const box = (await blocks.first().boundingBox())!;
  await pickUp(page, blocks.last(), box.x + box.width - 12, box.y + box.height - 3);
  const line = page.locator(".notion-dropcursor.prosemirror-dropcursor-block");
  await expect(line).toBeVisible();
  await expect(page.locator(".columns-drop-indicator")).toHaveCount(0);
  await page.mouse.up();
  await expect(editor(page).locator(".node-columns")).toHaveCount(0);
  await expect(blocks).toHaveText(["Alpha", "Gamma", "Beta"]);
  await expect(editor(page).locator(".ProseMirror-selectednode, .ProseMirror-selectednoderange")).toHaveCount(0);
});

test("dragging a column's last block out removes the column and unwraps the row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await emptyDocument(page);
  await editor(page).locator("p").first().click();
  const p = (text: string) => editor(page).locator("p", { hasText: text });
  await page.keyboard.type("/2col");
  await page.getByRole("option", { name: /^2 columns/ }).click();
  const cols = editor(page).locator(".node-column");
  await cols.first().locator("p").click();
  await page.keyboard.type("Alpha");
  await cols.last().locator("p").click();
  await page.keyboard.type("Gamma");
  await editor(page).locator(":scope > p").last().click();
  await page.keyboard.type("Beta");
  await expect(editor(page).locator(".node-column")).toHaveCount(2);
  await page.waitForTimeout(100);
  // An ordinary drop of Gamma below Beta. Pass over Beta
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

for (const side of ["left", "gutter", "right"]) {
  test(`a block can be reordered in the ${side} margin`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await paragraphs(page, ["Alpha", "Beta", "Gamma"]);
    const blocks = editor(page).locator("p");
    const box = (await blocks.first().boundingBox())!;
    const x = side === "right" ? box.x + box.width + 40 : box.x - (side === "left" ? 80 : 16);
    const y = box.y + box.height - 3;
    await pickUp(page, blocks.last(), x, y);
    const line = page.locator(".notion-dropcursor.prosemirror-dropcursor-block");
    await expect(line).toBeVisible();
    expect(Math.abs((await line.boundingBox())!.y - y)).toBeLessThan(10);
    await page.mouse.up();
    await expect(blocks).toHaveText(["Alpha", "Gamma", "Beta"]);
    await expect(editor(page).locator(".ProseMirror-selectednode, .ProseMirror-selectednoderange")).toHaveCount(0);
    await expect(line).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(blocks).toHaveText(["Alpha", "Beta", "Gamma"]);
  });
}

for (const list of [false, true]) {
  test(`the drop line stays outside a wrapped ${list ? "list item" : "paragraph"}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    await paragraphs(page, [list ? "- Source" : "Source", "Middle", "Target"]);
    const surface = editor(page);
    await page.keyboard.insertText(" several words that wrap".repeat(12));
    const rows = surface.locator(list ? "li p" : "p");
    await page.addStyleTag({ content: ".ProseMirror p { max-width: 360px }" });
    const box = (await rows.nth(2).boundingBox())!;
    expect(box.height).toBeGreaterThan(100);
    const x = box.x + 12;
    await pickUp(page, rows.first(), x, box.y + 8);
    const line = page.locator(".notion-dropcursor.prosemirror-dropcursor-block");
    for (const fraction of [0.15, 0.35, 0.47, 0.8, 0.55]) {
      for (const dx of [0, 320, list ? -20 : 0]) {
        await page.mouse.move(x + dx, box.y + box.height * fraction);
        // Crossing from the bullet to text starts with dragenter before dragover.
        await page.mouse.move(x + dx + 1, box.y + box.height * fraction);
        await expect(line).toBeVisible();
        const y = (await line.boundingBox())!.y;
        expect(Math.abs(y - (box.y + (fraction < 0.5 ? 0 : box.height)))).toBeLessThan(10);
      }
    }
    await page.mouse.up();
    await expect(rows.nth(2)).toHaveText("Source");
  });
}

test("a block dropped between sentences leaves the paragraph intact", async ({ page }) => {
  const text = "First sentence. Second sentence.";
  await paragraphs(page, ["Source", "Middle", text]);
  const blocks = editor(page).locator("p");
  const box = (await blocks.last().boundingBox())!;
  await pickUp(page, blocks.first(), box.x + 100, box.y + 4);
  const line = page.locator(".notion-dropcursor");
  await expect(line).toHaveCount(1);
  await expect(line).toHaveClass(/prosemirror-dropcursor-block/);
  const middle = (await blocks.nth(1).boundingBox())!;
  const gap = (middle.y + middle.height + box.y) / 2;
  const indicator = (await line.boundingBox())!;
  expect(Math.abs(indicator.y + indicator.height / 2 - gap)).toBeLessThan(1);
  await page.mouse.up();
  await expect(blocks).toHaveText(["Middle", "Source", text]);
});

test("the same gap has one drop line from either block and the gutter", async ({ page }) => {
  await paragraphs(page, ["Alpha", "Beta", "Gamma"]);
  const blocks = editor(page).locator("p");
  await page.addStyleTag({ content: ".ProseMirror > p + p { margin-top: 24px }" });
  const upper = (await blocks.first().boundingBox())!;
  const lower = (await blocks.nth(1).boundingBox())!;
  const bottom = upper.y + upper.height;
  const center = (bottom + lower.y) / 2;
  const x = upper.x + 24;
  await pickUp(page, blocks.last(), x, bottom - 3);
  const line = page.locator(".notion-dropcursor");
  for (const [left, top] of [[x, bottom - 3], [x, center], [x, lower.y + 3], [upper.x - 12, center]] as const) {
    await page.mouse.move(left, top);
    await page.mouse.move(left + 1, top);
    await expect(line).toHaveCount(1);
    const rect = (await line.boundingBox())!;
    expect(Math.abs(rect.y + rect.height / 2 - center)).toBeLessThan(1);
  }
  await page.mouse.up();
  await expect(blocks).toHaveText(["Alpha", "Gamma", "Beta"]);
});
