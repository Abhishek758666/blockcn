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

test("import shows a report before it replaces the document", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("Keep me");
  await expect(editor(page)).toContainText("Keep me");
  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("menuitem", { name: "Import…" }).click();
  await page.getByLabel("Import a Markdown, HTML, or Word file").setInputFiles({
    name: "note.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("# Imported\n\nHello"),
  });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("2 blocks, 0 unknown, 0 images to re-upload.");
  await dialog.getByRole("button", { name: "Replace document" }).click();
  await expect(editor(page)).toContainText("Imported");
  await expect(editor(page)).not.toContainText("Keep me");
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor(page)).toContainText("Keep me");
});

test("PDF is offered as a print of the document", async ({ page }) => {
  await page.goto("/");
  await expect(editor(page)).toContainText(/Welcome to blockcn/i);
  await page.getByRole("button", { name: "File" }).click();
  await expect(page.getByRole("menuitem", { name: "PDF" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Word (.docx)" })).toBeVisible();
});
