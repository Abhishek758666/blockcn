import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("Word download is a docx file", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("Export me");
  await expect(editor(page)).toContainText("Export me");
  await page.getByRole("button", { name: "File" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Word (.docx)" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.docx$/);
});

test("PDF is offered as a print of the document", async ({ page }) => {
  await page.goto("/");
  await expect(editor(page)).toContainText("Node gallery");
  await page.getByRole("button", { name: "File" }).click();
  await expect(page.getByRole("menuitem", { name: "PDF" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Word (.docx)" })).toBeVisible();
});
