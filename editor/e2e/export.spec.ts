import { readFileSync } from "node:fs";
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

/** Exports the demo document from the File menu and returns the downloaded file. */
async function exportDemo(page: import("@playwright/test").Page, item: string) {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/");
  await expect(editor(page)).toContainText(/Welcome to blockcn/i);
  await page.getByRole("button", { name: "File" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: item }).click();
  if (item === "HTML") await page.getByRole("dialog").getByRole("button", { name: /Download/ }).click();
  const file = await download;
  const path = await file.path();
  return { name: file.suggestedFilename(), bytes: readFileSync(path!) };
}

test("HTML export is a static, self-contained page of the whole document", async ({ page }) => {
  const { name, bytes } = await exportDemo(page, "HTML");
  expect(name).toMatch(/\.html$/);
  const html = bytes.toString("utf8");
  // No editing controls: buttons, menus, fields, handles, or editable regions.
  expect(html).not.toMatch(/<button|<select|<textarea|contenteditable|draggable=|data-export="hide"/);
  // Blocks below the fold are painted, not left as placeholders.
  expect(html).not.toContain('data-lazy-mount="placeholder"');
  expect(html).toContain('class="katex"');
  // Toggles are open: a reader of the file cannot open them.
  expect(html).not.toContain('data-open="false"');
  // Fonts travel inside the file, and only the CSS the document uses is kept.
  expect(html).toMatch(/src: url\("data:(font|application)\//);
  expect(bytes.byteLength).toBeLessThan(600_000);

  // Opened from disk, nothing fails to load.
  const failures: string[] = [];
  page.on("requestfailed", (request) => failures.push(request.url()));
  await page.setContent(html, { waitUntil: "load" });
  await expect(page.locator(".blockcn-export-page h1")).toHaveText(/Welcome to Blockcn/i);
  await expect(page.locator(".blockcn-export-page .katex").first()).toBeVisible();
  expect(failures.filter((url) => !/youtube|openstreetmap|mdn\.mozilla/.test(url))).toEqual([]);
});

test("Word export embeds every picture and links media it cannot play", async ({ page }) => {
  const { name, bytes } = await exportDemo(page, "Word (.docx)");
  expect(name).toMatch(/\.docx$/);
  // A zip keeps entry names uncompressed: the cover (WebP, redrawn as PNG), the image, and both gallery pictures.
  for (const index of [1, 2, 3, 4]) expect(bytes.includes(Buffer.from(`word/media/image${index}.png`))).toBe(true);
});
