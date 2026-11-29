import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

// Reduced HTML in the shape those apps put on the clipboard. Real captures,
// and the parse rules that should keep their structure, are Q3.
const fixture = (name: string) =>
  readFileSync(path.join(import.meta.dirname, "fixtures/paste", name), "utf8");

async function pasteHtml(page: Page, html: string, plain: string) {
  await page.evaluate(
    async ({ html, plain }) => {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([plain], { type: "text/plain" }),
        }),
      ]);
    },
    { html, plain },
  );
  await editor(page).locator("p").first().click();
  await page.keyboard.press("ControlOrMeta+v");
}

test("ambiguous markdown paste can be converted, and undo restores the plain text", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await emptyDocument(page);
  const groceries = "Groceries:\n- note: remember milk\n- eggs";
  await page.evaluate((text) => navigator.clipboard.writeText(text), groceries);
  await editor(page).click();
  await page.keyboard.press("Control+v");

  const live = page.locator("[data-markdown-paste-live]");
  await expect(live).toHaveText("Pasted as plain text. Paste as Markdown.");
  await expect(editor(page).locator("li")).toHaveCount(0);
  await expect(editor(page)).toContainText("remember milk");

  const convert = page.getByRole("button", { name: "Paste as Markdown" });
  await expect(convert).toBeVisible();
  await convert.focus();
  await convert.click();
  await expect(editor(page).locator("li")).toHaveCount(2);
  await expect(live).toHaveText("");

  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor(page).locator("li")).toHaveCount(0);
  await expect(editor(page)).toContainText("remember milk");
  await expect(editor(page)).toContainText("- note: remember milk");
});

test("a Google Docs HTML paste keeps the heading, bold text, and list", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await emptyDocument(page);
  await pasteHtml(page, fixture("google-docs.html"), "From Docs");
  await expect(editor(page).locator("h1")).toHaveText("From Docs");
  await expect(editor(page).locator("strong, b").filter({ hasText: "Bold line" })).toBeVisible();
  await expect(editor(page).locator("li")).toHaveText(["Milk", "Eggs"]);
});

test("a Word HTML paste keeps the heading and the link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await emptyDocument(page);
  await pasteHtml(page, fixture("word.html"), "From Word");
  await expect(editor(page).locator("h1")).toHaveText("From Word");
  await expect(editor(page).locator("a")).toHaveAttribute("href", "https://example.com/");
  await expect(editor(page).locator("a")).toHaveText("the note");
});

test("a Notion HTML paste keeps the heading and the nested list", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await emptyDocument(page);
  await pasteHtml(page, fixture("notion.html"), "From Notion");
  await expect(editor(page).locator("h2")).toHaveText("From Notion");
  await expect(editor(page).locator("li")).toHaveCount(2);
  await expect(editor(page).locator("ul ul")).toHaveCount(1);
});
