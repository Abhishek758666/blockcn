import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test.describe("phone", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test("the touch handle sits in the gutter, on the page and clear of the text", async ({ page }) => {
    await page.goto("/");
    const block = editor(page).locator(":scope > p").first();
    await block.tap();
    const handle = page.locator(".drag-handle");
    await expect(handle).toBeVisible();
    const box = (await handle.boundingBox())!;
    const text = (await editor(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(text.x + 1);
    // Each button is still a comfortable touch target.
    for (const button of await handle.getByRole("button").all()) {
      const size = (await button.boundingBox())!;
      expect(size.width).toBeGreaterThanOrEqual(24);
      expect(size.height).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("columns stack on a phone", async ({ page }) => {
    await page.goto("/");
    const columns = editor(page).locator(".node-column");
    await columns.first().scrollIntoViewIfNeeded();
    const [first, second] = [(await columns.nth(0).boundingBox())!, (await columns.nth(1).boundingBox())!];
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height - 1);
    expect(Math.abs(second.x - first.x)).toBeLessThanOrEqual(1);
  });

  test("the touch handle menu moves a block up", async ({ page }) => {
    await emptyDocument(page);
    await page.keyboard.type("Alpha");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Beta");
    await page.getByRole("button", { name: "Open block menu / drag to reorder" }).click();
    // The shortcut is drawn as key icons; the readable chord is the icons' accessible label.
    const moveUp = page.getByRole("menuitem", { name: /Move up/ });
    await expect(moveUp.locator("[aria-label]")).toHaveAttribute("aria-label", /ArrowUp/);
    const moveDown = page.getByRole("menuitem", { name: /Move down/ });
    await expect(moveDown.locator("[aria-label]")).toHaveAttribute("aria-label", /ArrowDown/);
    await expect(moveDown).toBeDisabled();
    await moveUp.click();
    await expect(editor(page).locator("p")).toHaveText(["Beta", "Alpha"]);
  });

  test("the touch handle menu moves a block down", async ({ page }) => {
    await emptyDocument(page);
    await page.keyboard.type("Alpha");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Beta");
    for (let step = 0; step < 8; step += 1) await page.keyboard.press("ArrowLeft");
    await expect
      .poll(() => editor(page).evaluate(() => window.getSelection()?.anchorNode?.textContent ?? ""))
      .toBe("Alpha");
    await page.getByRole("button", { name: "Open block menu / drag to reorder" }).click();
    await page.getByRole("menuitem", { name: /Move down/ }).click();
    await expect(editor(page).locator("p")).toHaveText(["Beta", "Alpha"]);
  });

  test("a long press on the touch handle drags a block up", async ({ page }) => {
    await emptyDocument(page);
    await page.keyboard.type("Alpha");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Beta");
    await page.waitForTimeout(600);
    const grip = page.getByRole("button", { name: "Open block menu / drag to reorder" });
    const gripBox = await grip.boundingBox();
    expect(gripBox).toBeTruthy();
    const x = gripBox!.x + gripBox!.width / 2;
    const y = gripBox!.y + gripBox!.height / 2;
    const dispatchPointer = (type: string, clientY: number) =>
      page.evaluate(
        ({ type, x, clientY }) => {
          document.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              pointerId: 1,
              pointerType: "touch",
              clientX: x,
              clientY,
              button: 0,
              buttons: type === "pointerup" ? 0 : 1,
              isPrimary: true,
            }),
          );
        },
        { type, x, clientY },
      );
    await grip.evaluate((node, point) => {
      node.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: "touch",
          clientX: point.x,
          clientY: point.y,
          button: 0,
          buttons: 1,
          isPrimary: true,
        }),
      );
    }, { x, y });
    await expect(grip).toHaveAttribute("data-touch-drag", "dragging");
    const alpha = editor(page).locator("p").first();
    const alphaBox = await alpha.boundingBox();
    expect(alphaBox).toBeTruthy();
    await dispatchPointer("pointermove", alphaBox!.y - 2);
    await expect(page.locator("[data-touch-drop]")).toBeVisible();
    await dispatchPointer("pointerup", alphaBox!.y - 2);
    await expect(editor(page).locator("p")).toHaveText(["Beta", "Alpha"]);
    await expect(editor(page).locator(".ProseMirror-selectednode, .ProseMirror-selectednoderange")).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(editor(page).locator("p")).toHaveText(["Alpha", "Beta"]);
  });

  // Columns used to stack by accident (a broken flex layout); now a narrow layout stacks on
  // purpose ("columns stack on a phone" above) and a wide one keeps them side by side.
  test("no horizontal page scroll at 360px", async ({ page }) => {
    await page.goto("/");
    await expect(editor(page)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(editor(page).locator(".node-column")).toHaveCount(2);
  });
});
