import { expect, test } from "@playwright/test";
import { editor } from "./helpers";

test("naming a version keeps the name in the list", async ({ page }) => {
  await page.goto("/?historyMs=1500");
  const surface = editor(page);
  await expect(surface).toContainText(/Welcome to blockcn/i);
  await page.getByRole("button", { name: "History", exact: true }).click();
  const versions = page.getByRole("list", { name: "Versions" });
  await expect(versions.getByRole("listitem")).toHaveCount(1);
  await versions.getByRole("listitem").first().getByRole("button").click();
  await page.getByLabel("Version name").fill("Launch");
  await page.getByRole("button", { name: "Name this version" }).click();
  await expect(versions.getByRole("button", { name: /Launch/ })).toBeVisible();
});

test("edit, wait, and restore an older version", async ({ page }) => {
  await page.goto("/?historyMs=1500");
  const surface = editor(page);
  await expect(surface).toContainText(/Welcome to blockcn/i);
  await page.getByRole("button", { name: "History", exact: true }).click();
  const versions = page.getByRole("list", { name: "Versions" });
  await expect(versions.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Close history" }).click();
  await surface.locator("h1").first().click();
  await page.keyboard.type("Zephyr ");
  await expect(surface).toContainText("Zephyr");
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(versions.getByRole("listitem")).toHaveCount(2, { timeout: 5000 });
  await versions.getByRole("listitem").nth(1).getByRole("button").click();
  const preview = page.getByRole("region", { name: "Version preview" });
  await expect(preview).toContainText(/Welcome to blockcn/i);
  await expect(preview).not.toContainText("Zephyr");
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(surface).not.toContainText("Zephyr");
  await expect(surface).toContainText(/Welcome to blockcn/i);
});
