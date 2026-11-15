import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("a code block shows line numbers, and Escape then Tab does not indent", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).locator("p").click();
  await page.keyboard.type("/code");
  await page.keyboard.press("Enter");
  const block = editor(page).locator(".code-block");
  await block.locator("pre").click();
  await page.keyboard.type("alpha");
  await page.getByRole("button", { name: "Line numbers" }).click();
  await expect(block.locator(".code-gutter")).toContainText("1");
  await page.keyboard.press("Home");
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString() ?? "")).toBe("");
  await page.keyboard.press("Tab");
  await expect(block.locator("pre")).toContainText("alpha");
  const indented = (await block.locator("pre").innerText()).replace(/\s+$/, "");
  expect(indented.startsWith("  ")).toBe(true);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  await expect(block.locator("pre")).toHaveText(indented);
});
