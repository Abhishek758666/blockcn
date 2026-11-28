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
  await expect(surface).not.toContainText(/Welcome to blockcn/i);
});

test("a link opens on Ctrl/⌘+click while editing, and a plain click keeps editing", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { opened: string[] }).opened = [];
    window.open = ((url: string) => {
      (window as unknown as { opened: string[] }).opened.push(url);
      return null;
    }) as typeof window.open;
  });
  await page.goto("/");
  const link = editor(page).locator("a", { hasText: /^link$/ }).first();
  await expect(link).toBeVisible();
  const opened = () => page.evaluate(() => (window as unknown as { opened: string[] }).opened);
  await link.click();
  expect(await opened()).toEqual([]);
  await link.click({ modifiers: ["ControlOrMeta"] });
  await expect.poll(opened).toHaveLength(1);
});

test("a link opens on a plain click in read-only mode", async ({ page }) => {
  await page.goto("/?readonly=1");
  const link = editor(page).locator("a", { hasText: /^link$/ }).first();
  await expect(link).toBeVisible();
  const popup = page.waitForEvent("popup");
  await link.click();
  expect((await popup).url()).not.toBe("about:blank");
});
