import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("a math block opens a LaTeX field on click, saves on Enter, and undoes", async ({ page }) => {
  await page.goto("/");
  const block = editor(page).locator(".block-math-inner").first();
  await block.scrollIntoViewIfNeeded();
  const before = await block.getAttribute("data-latex");
  await block.click();
  const field = page.getByRole("textbox", { name: "LaTeX formula" });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(before!);
  await field.fill("a^2 + b^2 = c^2");
  await page.keyboard.press("Enter");
  await expect(field).toHaveCount(0);
  await expect(block).toHaveAttribute("data-latex", "a^2 + b^2 = c^2");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(block).toHaveAttribute("data-latex", before!);
});

test("inline math edits in place, and Esc keeps the formula", async ({ page }) => {
  await page.goto("/");
  const inline = editor(page).locator('[data-type="inline-math"]').first();
  await inline.scrollIntoViewIfNeeded();
  const before = await inline.getAttribute("data-latex");
  await inline.click();
  const field = page.getByRole("textbox", { name: "LaTeX formula" });
  await expect(field).toBeFocused();
  // The popover paints above the blocks after it (the math block's KaTeX is positioned).
  const onTop = await field.evaluate((input) => {
    const box = input.getBoundingClientRect();
    return document.elementFromPoint(box.left + 8, box.top + box.height / 2) === input;
  });
  expect(onTop).toBe(true);
  await field.fill("x_1");
  await page.keyboard.press("Escape");
  await expect(field).toHaveCount(0);
  await expect(inline).toHaveAttribute("data-latex", before!);
  await inline.click();
  await field.fill("x_1");
  await page.keyboard.press("Enter");
  await expect(inline).toHaveAttribute("data-latex", "x_1");
});

test("$$ and a space opens the new math block's field, and the formula typed next renders", async ({ page }) => {
  await emptyDocument(page);
  // Type straight on: before, the block was left selected and the first character replaced it.
  await page.keyboard.type("$$ E=mc^2");
  const field = page.getByRole("textbox", { name: "LaTeX formula" });
  await expect(field).toHaveValue("E=mc^2");
  await page.keyboard.press("Enter");
  const block = editor(page).locator('.block-math-inner[data-latex="E=mc^2"]');
  await expect(block).toHaveCount(1);
  await expect(block.locator(".katex")).toHaveCount(1);
});

test("the math block slash command opens its field", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).locator("p").click();
  await page.keyboard.type("/math");
  await page.getByRole("option", { name: /Math block/ }).click();
  const field = page.getByRole("textbox", { name: "LaTeX formula" });
  await expect(field).toBeFocused();
  await field.fill("\\sqrt{2}");
  await page.keyboard.press("Enter");
  await expect(editor(page).locator('.block-math-inner[data-latex="\\\\sqrt{2}"]')).toHaveCount(1);
});

test("math is not editable in read-only mode", async ({ page }) => {
  await page.goto("/?readonly=1");
  const block = editor(page).locator(".block-math-inner").first();
  await block.scrollIntoViewIfNeeded();
  await block.click();
  await expect(page.getByRole("textbox", { name: "LaTeX formula" })).toHaveCount(0);
});
