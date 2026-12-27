import { expect, test } from "@playwright/test";
import { editor, starterHeading } from "./helpers";

test("?dir=rtl lays the editor out right to left", async ({ page }) => {
  await page.goto("/?dir=rtl");
  const frame = page.locator("[data-editor-frame]");
  await expect(frame).toHaveAttribute("dir", "rtl");
  const padding = await frame.evaluate((element) => {
    const style = getComputedStyle(element);
    return { left: style.paddingLeft, right: style.paddingRight };
  });
  expect(padding).toEqual({ left: "0px", right: "56px" });

  // The block handle appears on the right of the hovered block.
  await starterHeading(page);
  const paragraph = editor(page).locator("p").nth(1);
  const handle = page.locator(".drag-handle").first();
  // The drag handle chunk loads after first paint. Move across two blocks so
  // the plugin positions the handle after it has attached.
  await editor(page).locator("p").nth(2).hover();
  await paragraph.hover();
  await expect(handle).toHaveCSS("opacity", "1");
  await expect
    .poll(async () => {
      const [handleBox, blockBox] = [await handle.boundingBox(), await paragraph.boundingBox()];
      if (!handleBox || !blockBox) return 0;
      return handleBox.x - (blockBox.x + blockBox.width);
    })
    .toBeGreaterThan(-4);
});
