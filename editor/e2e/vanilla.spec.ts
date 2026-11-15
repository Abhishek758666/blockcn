import { expect, test } from "@playwright/test";

test("the vanilla editor bolds from the toolbar and inserts a slash block", async ({ page }) => {
  await page.goto("/vanilla.html");
  const editor = page.locator(".ProseMirror");
  await editor.click();
  await page.keyboard.type("Hello");
  await page.keyboard.press("ControlOrMeta+a");
  await page.getByRole("button", { name: "Bold" }).click();
  await expect(editor.locator("strong")).toHaveText("Hello");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("/");
  await page.getByRole("option", { name: "Heading 1" }).click();
  await expect(editor.locator("h1")).toBeVisible();
  await page.getByRole("toolbar", { name: "Formatting" }).getByRole("button", { name: "Bold" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: "Italic" })).toBeFocused();
});
