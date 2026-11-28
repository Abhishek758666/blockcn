import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("an image below the fold stays a placeholder until it scrolls into view", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await emptyDocument(page);
  const spacers = Array.from({ length: 80 }, (_, index) => `<p>spacer ${index}</p>`).join("");
  // The image first: the paste scrolls to the caret after the last spacer, so the image is off screen.
  const html = `<img src="https://example.com/below-fold.png" alt="Below the fold">${spacers}`;
  await page.evaluate(async (markup) => {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([markup], { type: "text/html" }),
        "text/plain": new Blob(["spacer"], { type: "text/plain" }),
      }),
    ]);
  }, html);
  await editor(page).locator("p").first().click();
  await page.keyboard.press("ControlOrMeta+v");

  const placeholder = editor(page).locator("[data-lazy-mount='placeholder']").last();
  await expect(placeholder).toBeAttached();
  await expect(editor(page).locator("img[alt='Below the fold']")).toHaveCount(0);

  await placeholder.scrollIntoViewIfNeeded();
  await expect(editor(page).locator("img[alt='Below the fold']")).toBeVisible();
});
