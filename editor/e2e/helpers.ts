import { expect, type Locator, type Page } from "@playwright/test";

// A 1×1 transparent PNG.
export const PNG = [
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137,
  0, 0, 0, 13, 73, 68, 65, 84, 120, 156, 99, 248, 15, 4, 0, 9, 251, 3, 253, 227, 85, 242, 156, 0, 0, 0, 0, 73, 69, 78,
  68, 174, 66, 96, 130,
];

export const editor = (page: Page) => page.locator(".ProseMirror").first();

/** Starts from an empty document in the local demo. */
export async function emptyDocument(page: Page, url = "/") {
  await page.goto(url);
  const surface = editor(page);
  await expect(surface).toBeVisible();
  // Wait until the starter document is actually in the editor. Clearing before
  // it lands lets a later setContent restore it, and a click in the middle of
  // that text inserts "/" as a character instead of opening the slash menu.
  await expect(surface).toContainText(/Welcome to blockcn/i);
  await surface.locator("h1").first().click();
  // The first Select-all selects the current block; the second selects every block.
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await expect(surface).not.toContainText(/Welcome to blockcn/i);
}

/** Drops a file on the editor, the way a browser drag-and-drop would. */
export async function dropFile(page: Page, name: string, type: string, bytes: number[]) {
  const dataTransfer = await page.evaluateHandle(
    ({ name, type, bytes }) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], name, { type }));
      return transfer;
    },
    { name, type, bytes },
  );
  // ProseMirror ignores drops it can't map to a document position, so drop on the editor's first block.
  const box = (await editor(page).locator("> *").first().boundingBox())!;
  await editor(page).dispatchEvent("drop", {
    dataTransfer,
    clientX: box.x + box.width / 2,
    clientY: box.y + box.height / 2,
  });
}

/** Moves the menu highlight onto `item` with ArrowDown, then stops. */
export async function highlightMenuItem(page: Page, item: Locator) {
  await expect(item).toBeVisible();
  const isHighlighted = () =>
    item.evaluate(
      (element) =>
        element.hasAttribute("data-highlighted") ||
        element.getAttribute("aria-selected") === "true" ||
        element === document.activeElement,
    );
  for (let step = 0; step < 12; step += 1) {
    // The highlight renders after the key press. Reading it at once on a slow
    // machine sees the previous item, and one more ArrowDown skips past this one.
    const highlighted = await expect
      .poll(isHighlighted, { timeout: 400 })
      .toBe(true)
      .then(() => true, () => false);
    if (highlighted) return;
    await page.keyboard.press("ArrowDown");
  }
  throw new Error("menu item was not highlighted");
}
