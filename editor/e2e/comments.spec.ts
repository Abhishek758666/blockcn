import { expect, test, type Page } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

const popover = (page: Page) => page.locator("[data-blockcn-comments]");
const sidebar = (page: Page) => page.getByRole("complementary", { name: "Comments" });

async function typeSentence(page: Page) {
  await emptyDocument(page);
  await page.keyboard.type("Ship the release on Friday");
}

test("select text, comment, reply, and resolve", async ({ page }) => {
  await typeSentence(page);
  await editor(page).getByText("Ship the release on Friday").dblclick({ position: { x: 80, y: 8 } });
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe("release");

  await page.getByRole("button", { name: "Add comment" }).click();
  const composer = popover(page).getByRole("combobox", { name: "New comment" });
  await expect(composer).toBeFocused();
  await composer.fill("Can we move this to Monday?");
  await popover(page).getByRole("button", { name: "Comment", exact: true }).click();

  await expect(editor(page).locator(".blockcn-comment")).toHaveText("release");
  const reply = popover(page).getByRole("combobox", { name: "Reply" });
  await expect(reply).toBeFocused();
  await reply.fill("Friday is fine.");
  await popover(page).getByRole("button", { name: "Reply", exact: true }).click();
  await expect(popover(page).getByText("Friday is fine.")).toBeVisible();
  await expect(sidebar(page).getByRole("button", { name: "Comment thread on “release”" })).toContainText("1 reply");

  await popover(page).getByRole("button", { name: "Resolve" }).click();
  await expect(popover(page)).toHaveCount(0);
  await expect(editor(page).locator(".blockcn-comment")).toHaveCount(0);
  await sidebar(page).getByRole("button", { name: "Resolved", exact: true }).click();
  await expect(sidebar(page).getByRole("button", { name: "Comment thread on “release”" })).toBeVisible();
});

test("the keyboard shortcut opens the composer and Escape returns to the text", async ({ page }) => {
  await typeSentence(page);
  for (let step = 0; step < "Friday".length; step += 1) await page.keyboard.press("Shift+ArrowLeft");
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe("Friday");
  await page.keyboard.press("ControlOrMeta+Alt+m");
  const composer = popover(page).getByRole("combobox", { name: "New comment" });
  await expect(composer).toBeFocused();
  await composer.fill("Which Friday?");
  await composer.press("ControlOrMeta+Enter");
  await expect(editor(page).locator(".blockcn-comment")).toHaveText("Friday");

  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);
  await expect(editor(page)).toBeFocused();
  // The caret is back in the commented word: the shortcut opens its thread.
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ControlOrMeta+Alt+m");
  await expect(popover(page).getByText("Which Friday?")).toBeVisible();
});
