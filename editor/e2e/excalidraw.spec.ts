import { expect, test } from "@playwright/test";
import type { Editor } from "@tiptap/core";
import { editor } from "./helpers";

test("inline drawing starts under the pointer after a layout shift", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  const block = editor(page).locator(".excalidraw-block").first();
  await block.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const canvas = block.locator(".excalidraw").first();
  await expect(canvas).toBeVisible();
  await block.click();
  await block.getByTitle(/^Rectangle —/).click();
  // Move the block without resizing it or sending a scroll event.
  await block.evaluate((el) => {
    el.style.position = "relative";
    el.style.top = "80px";
  });
  const box = (await canvas.boundingBox())!;
  const x = Math.round(box.x + box.width * 0.6);
  const y = Math.round(box.y + box.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y + 60, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => editor(page).evaluate((el) => {
    const doc = (el as HTMLElement & { editor: Editor }).editor.getJSON();
    const scene = doc.content?.find((node) => node.type === "excalidrawBlock")?.attrs?.scene;
    if (!scene) return null;
    const { elements, appState } = JSON.parse(scene);
    if (!elements.length) return null;
    return (elements[0].y + appState.scrollY) * appState.zoom.value;
  })).toBeCloseTo(y - box.y, 0);
});
