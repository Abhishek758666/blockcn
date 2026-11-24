import { expect, test } from "@playwright/test";
import { editor } from "./helpers";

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
