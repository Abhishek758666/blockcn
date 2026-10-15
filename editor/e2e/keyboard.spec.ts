import { expect, test } from "@playwright/test";
import { editor, emptyDocument, highlightMenuItem } from "./helpers";

test("type, run a slash command, and format text", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("/heading");
  await expect(page.locator("[cmdk-root]")).toBeVisible();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Release notes");
  await expect(editor(page).locator("h1")).toHaveText("Release notes");

  await page.keyboard.press("Enter");
  await page.keyboard.type("Bold move");
  await page.keyboard.press("Shift+Home");
  // ProseMirror picks up a native selection change asynchronously; the
  // toolbar appears once it has, so the shortcut applies to the selection.
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+b");
  await expect(editor(page).locator("p strong")).toHaveText("Bold move");
});

test("arrow keys move through the slash menu", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("/");
  const menu = page.locator("[cmdk-root]");
  await expect(menu).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Notes");
  await expect(editor(page).locator("h1")).toHaveText("Notes");
});

test("Alt+F10 focuses the formatting toolbar and arrows move between controls", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("Hello");
  await page.keyboard.press("Shift+Home");
  const toolbar = page.getByRole("toolbar", { name: "Formatting" });
  await expect(toolbar).toBeVisible();
  await page.keyboard.press("Alt+F10");
  // Ask AI is the first control. ArrowRight walks Bold, then Italic.
  await expect(toolbar.getByRole("button", { name: "Ask AI" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(toolbar.getByRole("button", { name: "Bold" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(toolbar.getByRole("button", { name: "Italic" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(editor(page).locator("em")).toHaveText("Hello");
});

test("the side menu opens from the keyboard and moves a block down", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("Alpha");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Beta");
  // Walk out of Beta into Alpha, and wait until the caret is there.
  for (let step = 0; step < 8; step += 1) await page.keyboard.press("ArrowLeft");
  await expect
    .poll(() => editor(page).evaluate(() => window.getSelection()?.anchorNode?.textContent ?? ""))
    .toBe("Alpha");
  await page.keyboard.press("ControlOrMeta+/");
  const moveDown = page.getByRole("menuitem", { name: /Move down/ });
  await expect(moveDown).toBeEnabled();
  await highlightMenuItem(page, moveDown);
  await page.keyboard.press("Enter");
  await expect(editor(page).locator("p")).toHaveText(["Beta", "Alpha"]);
});

test("the table toolbar is keyboard reachable", async ({ page }) => {
  await emptyDocument(page);
  // Click the empty paragraph. The editor is at least 70vh, so a click on
  // .ProseMirror itself lands in the padding, not in the text.
  await editor(page).locator("p").click();
  await page.keyboard.type("/");
  await expect(page.locator("[cmdk-root]")).toBeVisible();
  await page.keyboard.type("table");
  await page.keyboard.press("Enter");
  const table = editor(page).locator("table");
  await expect(table).toBeVisible();
  await expect(table.locator("th").first()).toBeVisible();
  const toolbar = page.getByRole("toolbar", { name: "Table" });
  await toolbar.getByRole("button").first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(toolbar.getByRole("button").nth(1)).toBeFocused();
  await toolbar.getByRole("button", { name: "Header row" }).click();
  await expect(table.locator("th")).toHaveCount(0);
  await toolbar.getByRole("button", { name: "Cell background", exact: true }).click();
  await expect(table.locator("[style*='background']").first()).toBeVisible();
});
