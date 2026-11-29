import { expect, test } from "@playwright/test";
import { editor } from "./helpers";

test("Mod-F finds a word and Escape closes the panel", async ({ page }) => {
  await page.goto("/");
  const surface = editor(page);
  await expect(surface).toContainText(/Welcome to blockcn/i);
  await surface.locator("h1").first().click();
  await page.keyboard.press("ControlOrMeta+f");
  const panel = page.getByRole("search", { name: "Find" });
  await expect(panel).toBeVisible();
  const query = panel.getByRole("textbox", { name: "Find" });
  await expect(query).toBeFocused();
  await query.fill("gallery");
  await expect(panel.getByText(/\d+ of \d+/)).toBeVisible();
  await expect(surface.locator(".blockcn-find-match").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(surface).toBeFocused();
});
