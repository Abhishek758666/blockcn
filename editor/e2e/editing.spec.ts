import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("a callout emoji search finds an emoji outside the starter set", async ({ page }) => {
  await page.goto("/");
  await expect(editor(page)).toBeVisible();
  // The icon menu shows while the caret is in the callout; emoji are its second tab.
  const callout = editor(page).locator(".callout").first();
  await callout.locator(".callout-body p").first().click();
  await callout.getByRole("button", { name: "Callout icon" }).click();
  await page.getByRole("tab", { name: "Emoji" }).click();
  await page.getByRole("searchbox", { name: "Search emoji" }).fill("pizza");
  await page.getByRole("option", { name: "pizza", exact: true }).click();
  await expect(callout.locator(".callout-icon-trigger")).toHaveText("🍕");
});

test("typing # and a space makes a heading, and undo restores the shortcut", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("# ");
  await expect(editor(page).locator("h1")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor(page).locator("p").first()).toHaveText("# ");
});

test("select five blocks, delete them, and undo", async ({ page }) => {
  await emptyDocument(page);
  // History groups keystrokes closer than 500ms. Pause so undo restores the
  // five blocks and not the document from before it was cleared.
  await page.waitForTimeout(600);
  for (const word of ["one", "two", "three", "four", "five"]) {
    await page.keyboard.type(word);
    await page.keyboard.press("Enter");
  }
  await page.waitForTimeout(600);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await expect(editor(page)).not.toContainText("three");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor(page)).toContainText("one");
  await expect(editor(page)).toContainText("five");
});

test("select three blocks and turn them into a list", async ({ page }) => {
  await emptyDocument(page);
  for (const word of ["red", "green", "blue"]) {
    await page.keyboard.type(word);
    if (word !== "blue") await page.keyboard.press("Enter");
  }
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+a");
  const block = editor(page).locator("p").first();
  await block.hover();
  await page.getByRole("button", { name: "Open block menu / drag to reorder" }).click();
  await page.getByRole("menuitem", { name: "Turn into" }).click();
  await page.getByRole("menuitem", { name: "Bullet list" }).click();
  await expect(editor(page).locator("li")).toHaveCount(3);
  await expect(editor(page).locator("ul")).toHaveCount(1);
});

test("copy link to block writes a hash for that block", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await emptyDocument(page);
  await page.keyboard.type("Anchor");
  await editor(page).locator("p").first().hover();
  await page.getByRole("button", { name: "Open block menu / drag to reorder" }).click();
  await page.getByRole("menuitem", { name: "Copy link to block" }).click();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  const id = new URL(url).hash.replace(/^#/, "");
  expect(id.startsWith("block-")).toBe(true);
  await expect(editor(page).locator("p").first()).toHaveAttribute("id", id);
});

// The block's editable content mounts after React renders it. Type at once, with no click into the
// block, so the caret has to be there already.
for (const [command, type] of [
  ["code", "codeBlock"],
  ["callout", "callout"],
  ["toggle", "toggle"],
] as const) {
  test(`typing right after /${command} writes inside the new block`, async ({ page }) => {
    await emptyDocument(page);
    await page.keyboard.type(`/${command}`);
    await page.keyboard.press("Enter");
    await page.keyboard.type("abc");
    await expect
      .poll(() =>
        editor(page).evaluate((element, blockType) => {
          type Json = { type: string; text?: string; content?: Json[] };
          const doc = (element as HTMLElement & { editor: { getJSON(): Json } }).editor.getJSON();
          const text = (node: Json): string => (node.text ?? "") + (node.content ?? []).map(text).join("");
          const block = doc.content?.find((node) => node.type === blockType);
          return block ? text(block) : null;
        }, type),
      )
      .toBe("abc");
  });
}

// Labels with spaces can be typed in full. Before, the space closed the menu.
for (const [label, selector] of [
  ["Heading 2", "h2"],
  ["2 columns", '.columns[data-columns="2"]'],
  ["Table of contents", ".toc-block"],
] as const) {
  test(`typing "/${label}" and Enter inserts ${label}`, async ({ page }) => {
    await emptyDocument(page);
    await page.keyboard.type(`/${label.toLowerCase()}`);
    const menu = page.locator('[data-slot="slash-menu"]');
    await expect(menu.getByRole("option").first()).toContainText(label);
    await page.keyboard.press("Enter");
    await expect(menu).toHaveCount(0);
    await expect(editor(page).locator(selector)).toHaveCount(1);
    await expect(editor(page)).not.toContainText(`/${label.toLowerCase()}`);
  });
}

test("a slash in prose followed by a space does not keep the menu open", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("use / to insert");
  await expect(page.locator('[data-slot="slash-menu"]')).toHaveCount(0);
  await expect(editor(page)).toContainText("use / to insert");
});
