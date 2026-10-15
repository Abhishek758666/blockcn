import { expect, test } from "@playwright/test";
import { PNG, dropFile, editor, emptyDocument } from "./helpers";

test("dropping an image uploads it to the server", async ({ page }) => {
  await emptyDocument(page);
  await dropFile(page, "dot.png", "image/png", PNG);
  const image = editor(page).locator("img");
  await expect(image).toHaveAttribute("src", /localhost:8011\/uploads\/[0-9a-f-]+\.png$/);
});

test("a failed upload is shown on the block with Retry", async ({ page }) => {
  await page.route("**/api/upload", (route) =>
    route.fulfill({ status: 507, json: { error: "Upload storage is full." } }),
  );
  await emptyDocument(page);
  await dropFile(page, "dot.png", "image/png", PNG);
  await expect(page.getByText("Upload storage is full.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove" })).toBeVisible();
});

test("Retry sends the upload again after a failure", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/upload", (route) => {
    attempts += 1;
    if (attempts === 1) {
      return route.fulfill({ status: 507, json: { error: "Upload storage is full." } });
    }
    return route.continue();
  });
  await emptyDocument(page);
  await dropFile(page, "dot.png", "image/png", PNG);
  await expect(page.getByText("Upload storage is full.")).toBeVisible();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(editor(page).locator("img")).toHaveAttribute("src", /localhost:8011\/uploads\/[0-9a-f-]+\.png$/);
  expect(attempts).toBeGreaterThan(1);
});

test("undo removes a placeholder and cancels its upload", async ({ page }) => {
  let aborted = false;
  // The upload never answers, so it is still running when we undo.
  await page.route("**/api/upload", () => {});
  page.on("requestfailed", (request) => {
    if (request.url().includes("/api/upload")) aborted = true;
  });
  await emptyDocument(page);
  await dropFile(page, "dot.png", "image/png", PNG);
  await expect(page.getByRole("progressbar", { name: "Uploading dot.png" })).toBeVisible();
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await expect.poll(() => aborted).toBe(true);
});
