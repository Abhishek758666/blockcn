import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("inserts a footnote and jumps to it", async ({ page }) => {
  await emptyDocument(page);
  const surface = editor(page);
  await surface.click();
  await page.keyboard.press("Control+Alt+n");
  await page.keyboard.type("A note");
  await expect(surface).toContainText("A note");
  const reference = surface.locator(".footnote-ref button");
  await expect(reference).toHaveText("1");
  await reference.scrollIntoViewIfNeeded();
  await reference.click();
  await expect(surface.locator("[data-footnote]")).toBeVisible();
  await surface.locator("[data-footnote] button").click();
  await expect(surface).toBeFocused();
  const caretInNote = await surface.evaluate((node) => {
    const selection = node.ownerDocument.getSelection();
    const note = node.querySelector("[data-footnote]");
    return Boolean(note && selection?.anchorNode && note.contains(selection.anchorNode));
  });
  expect(caretInNote).toBe(false);
});
