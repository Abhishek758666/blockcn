import { expect, test } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

test("the gallery viewer steps with side arrows and shows the caption as a bold centred line", async ({ page }) => {
  await emptyDocument(page);
  await editor(page).locator("p").click();
  await page.keyboard.type("/gallery");
  await page.keyboard.press("Enter");
  await page.locator('input[type="file"]').last().setInputFiles(["public/logo-512.png", "public/logo-192.png"]);
  const tiles = editor(page).locator("[data-gallery] img");
  await expect(tiles).toHaveCount(2);
  await tiles.first().click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("1 of 2")).toBeVisible();
  const caption = dialog.getByRole("textbox", { name: "Alt text" });
  await expect(caption).toHaveCSS("text-align", "center");
  await expect(caption).toHaveCSS("font-weight", "600");

  // The arrows sit over the image's sides.
  const image = (await dialog.locator("img").boundingBox())!;
  const next = dialog.getByRole("button", { name: "Next image" });
  const nextBox = (await next.boundingBox())!;
  expect(nextBox.x).toBeGreaterThan(image.x + image.width / 2);
  expect(nextBox.y).toBeGreaterThan(image.y);
  expect(nextBox.y + nextBox.height).toBeLessThan(image.y + image.height);

  await next.click();
  await expect(dialog.getByText("2 of 2")).toBeVisible();
  await dialog.getByRole("button", { name: "Previous image" }).click();
  await expect(dialog.getByText("1 of 2")).toBeVisible();
});
