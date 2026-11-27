import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("a paragraph can be dragged from a column into a toggle", async ({ page }) => {
  // Both blocks have to stay on screen. A drag that scrolls the drop target
  // out from under the pointer never lands in the toggle.
  await page.setViewportSize({ width: 1280, height: 1500 });
  await page.goto("/");
  const left = editor(page).locator(".node-column").first().locator("p").first();
  const toggle = page.locator("[data-toggle]");
  await toggle.scrollIntoViewIfNeeded();
  await expect(left).toBeInViewport();
  const before = (await left.innerText()).trim();
  await left.hover();
  const handle = page.locator(".drag-handle");
  await expect(handle).toHaveCSS("opacity", "1");
  const body = toggle.locator(".toggle-body");
  const box = await body.boundingBox();
  if (!box) throw new Error("toggle body has no box");
  await handle.dragTo(body, {
    targetPosition: { x: Math.min(48, box.width / 2), y: box.height / 2 },
  });
  await expect(toggle).toContainText(before);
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
});
