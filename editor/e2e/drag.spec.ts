import { expect, test } from "@playwright/test";
import { editor } from "./helpers";

test("a paragraph can be dragged from a column into a toggle", async ({ page }) => {
  await page.goto("/");
  const left = editor(page).locator(".node-column").first().locator("p").first();
  await left.scrollIntoViewIfNeeded();
  const before = (await left.innerText()).trim();
  await left.hover();
  const handle = page.locator(".drag-handle");
  await expect(handle).toHaveCSS("opacity", "1");
  await handle.dragTo(page.locator("[data-toggle] .toggle-body"), { force: true });
  await expect(page.locator("[data-toggle]")).toContainText(before);
});
