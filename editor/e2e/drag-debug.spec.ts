import { test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("debug columns caret", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await emptyDocument(page);
  await editor(page).locator("p").first().click();
  await page.keyboard.type("/columns");
  await page.getByRole("option", { name: /^2 columns/ }).click();
  const afterClick = await page.evaluate(() => ({
    text: document.querySelector(".ProseMirror")?.textContent,
    html: document.querySelector(".ProseMirror")?.innerHTML,
    anchor: window.getSelection()?.anchorNode?.parentElement?.closest("[data-column], p, .columns")?.className
      ?? window.getSelection()?.anchorNode?.parentElement?.outerHTML?.slice(0, 180),
  }));
  console.log("AFTER CLICK", JSON.stringify(afterClick, null, 2));
  await page.keyboard.type("Moved text");
  const afterType = await page.evaluate(() => document.querySelector(".ProseMirror")?.innerHTML);
  console.log("AFTER TYPE", afterType);
});
