import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("an empty embed takes a URL, refuses sites off the allowlist, and embeds an allowed one", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).locator("p").click();
  await page.keyboard.type("/embed");
  await page.getByRole("option", { name: /^Embed/ }).click();

  const block = editor(page).locator("[data-embed-frame]");
  const field = block.getByRole("textbox", { name: "Page to embed" });
  await expect(block).toContainText("Allowed sites: openstreetmap.org");

  await field.click();
  await page.keyboard.type("https://example.com");
  await expect(field).toHaveValue("https://example.com");
  // The keystrokes went to the field, not into the document.
  await expect(editor(page).locator("p", { hasText: "example.com" })).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(block.getByRole("alert")).toHaveText("This site is not on the embed allowlist.");

  await field.fill("https://www.openstreetmap.org/export/embed.html?bbox=0%2C0%2C1%2C1");
  await block.getByRole("button", { name: "Embed" }).click();
  await expect(block.locator("iframe")).toHaveAttribute("src", /openstreetmap\.org/);

});
