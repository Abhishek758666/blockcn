import { expect, test } from "@playwright/test";
import { editor, emptyDocument, starterHeading } from "./helpers";

test("a paragraph can be dragged from a column into a toggle", async ({ page }) => {
  // Its own short document, so the column and the toggle are on screen together.
  await page.setViewportSize({ width: 1280, height: 900 });
  await emptyDocument(page);
  await editor(page).locator("p").first().click();
  await page.keyboard.type("/columns");
  await page.getByRole("option", { name: /^2 columns/ }).click();
  // insertColumns focuses the last column on the next frame. Typing before that
  // lands in the trailing paragraph, and /toggle later never opens the menu.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const node = window.getSelection()?.anchorNode;
        const el = node instanceof Element ? node : node?.parentElement;
        return Boolean(el?.closest("[data-column]"));
      }),
    )
    .toBe(true);
  await page.keyboard.type("Moved text");
  const left = editor(page).locator(".node-column p", { hasText: "Moved text" });
  await expect(left).toBeVisible();
  // The editor keeps an empty paragraph after a trailing layout: the toggle goes there.
  const trailing = editor(page).locator(":scope > p").last();
  await expect(trailing).not.toContainText("Moved text");
  await trailing.click();
  await page.keyboard.type("/toggle");
  const toggleOption = page.getByRole("option", { name: /^Toggle/ });
  await expect(toggleOption).toBeVisible();
  await toggleOption.click();
  await page.keyboard.type("Summary");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Inside");

  const toggle = page.locator("[data-toggle]");
  await expect(left).toBeInViewport();
  await expect(toggle).toBeInViewport();
  await left.hover();
  const handle = page.locator(".drag-handle");
  await expect(handle).toHaveCSS("opacity", "1");
  const body = toggle.locator(".toggle-body");
  const box = await body.boundingBox();
  if (!box) throw new Error("toggle body has no box");
  await handle.dragTo(body, {
    targetPosition: { x: Math.min(48, box.width / 2), y: box.height / 2 },
  });
  await expect(toggle).toContainText("Moved text");
  await expect(editor(page).locator(".ProseMirror-selectednode, .ProseMirror-selectednoderange")).toHaveCount(0);
});

test("a nested list item's handle can be reached and dragged", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await emptyDocument(page);
  await editor(page).locator("p").first().click();
  await page.keyboard.type("- Parent one");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Child A");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Child B");
  const childA = editor(page).locator("li li p", { hasText: "Child A" });
  const a = (await childA.boundingBox())!;
  await page.mouse.move(0, 0);
  await page.mouse.move(a.x + 20, a.y + a.height / 2, { steps: 4 });
  const handle = page.locator(".drag-handle");
  await expect.poll(async () => Math.round((await handle.boundingBox())!.y)).toBe(Math.round(a.y));
  const h = (await handle.boundingBox())!;
  // Travel to the grip over the bullet, as a pointer does; the handle stays on Child A.
  for (let x = a.x + 20; x >= h.x + h.width - 12; x -= 4) await page.mouse.move(x, h.y + h.height / 2);
  expect(Math.round((await handle.boundingBox())!.y)).toBe(Math.round(a.y));
  const b = (await editor(page).locator("li li p", { hasText: "Child B" }).boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(b.x + 40, b.y + b.height - 2, { steps: 10 });
  await page.mouse.up();
  await expect(editor(page).locator("li li p")).toHaveText(["Child B", "Child A"]);
  await expect(editor(page).locator(".ProseMirror-selectednode, .ProseMirror-selectednoderange")).toHaveCount(0);
});

test("the drag handle aligns with the first line of a wrapped heading", async ({ page }) => {
  await page.goto("/");
  const heading = await starterHeading(page);
  await heading.evaluate((el) => { el.style.width = "7em"; });
  const handle = page.locator(".drag-handle");
  // The lazy plugin must be listening before the hover sends its mousemove.
  await expect(handle).toBeAttached();
  await heading.hover();
  await expect(handle).toHaveCSS("opacity", "1");
  const center = await heading.evaluate((el) => {
    const line = parseFloat(getComputedStyle(el).lineHeight);
    return el.getBoundingClientRect().top + line / 2 - 1;
  });
  await expect.poll(async () => {
    const box = await handle.locator("svg").last().boundingBox();
    return box ? Math.abs(box.y + box.height / 2 - center) : Infinity;
  }).toBeLessThan(1);
});

for (const dir of ["ltr", "rtl"]) {
  test(`the ${dir} gutter follows blocks without hovering text`, async ({ page }) => {
    await emptyDocument(page, `/?dir=${dir}`);
    const surface = editor(page);
    await surface.locator("p").first().click();
    await page.keyboard.type("First");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Second");
    const handle = page.locator(".drag-handle");
    await expect(handle).toBeAttached();
    await page.mouse.move(0, 0);
    for (const text of ["First", "Second"]) {
      const box = (await surface.locator("p", { hasText: text }).boundingBox())!;
      const x = dir === "rtl" ? box.x + box.width + 18 : box.x - 18;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await expect(handle).toHaveCSS("opacity", "1");
      await expect.poll(async () => {
        const grip = await handle.boundingBox();
        return grip ? Math.abs(grip.y + grip.height / 2 - y) : Infinity;
      }).toBeLessThan(3);
    }
    await page.mouse.move(0, 0);
    await expect(handle).toHaveCSS("opacity", "0");
  });
}
