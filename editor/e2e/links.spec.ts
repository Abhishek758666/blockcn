import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("a pasted URL can become a bookmark", async ({ page }) => {
  await emptyDocument(page);
  const surface = editor(page);
  // Let the clear-document keystrokes close their history group before the paste.
  await page.waitForTimeout(600);
  await surface.evaluate((node, url) => {
    const data = new DataTransfer();
    data.setData("text/plain", url);
    node.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
  }, "https://example.com/hello");
  const menu = page.getByRole("menu", { name: "Link preview" });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Embed" })).toHaveCount(0);
  await menu.getByRole("menuitem", { name: "Bookmark" }).click();
  const card = surface.locator("[data-bookmark]");
  await expect(card).toContainText("example.com");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(card).toHaveCount(0);
  await expect(surface).not.toContainText("Node gallery");
});
