import { expect, test } from "@playwright/test";
import { emptyDocument } from "./helpers";

test("an Ask AI stream cut off mid-way is shown as cut off", async ({ page }) => {
  await page.route("**/api/ai", (route) =>
    route.fulfill({
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Blockcn-Stream": "v1",
        // The demo posts to the example server's origin.
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Expose-Headers": "X-Blockcn-Stream",
      },
      body: 'A partial rewrite\n\u0000BLOCKCN_ERROR:{"error":"The response hit the output limit and was cut off.","reason":"max_tokens"}',
    }),
  );
  await emptyDocument(page);
  await page.keyboard.type("Some text to improve");
  await page.keyboard.press("Shift+Home");
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
  await page.getByRole("button", { name: "Ask AI" }).click();
  await page.getByText("Improve writing").click();
  await expect(page.getByText("Response was cut off — accept anyway?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept anyway" })).toBeVisible();
});

test("Ask AI against the real server, cross-origin: a provider cut off mid-stream is shown as cut off", async ({
  page,
}) => {
  // No page.route: the demo posts to the example server on another origin, which streams from the stub provider.
  const response = page.waitForResponse((res) => res.url() === "http://localhost:8011/api/ai");
  await emptyDocument(page);
  await page.keyboard.type("Some text to improve");
  await page.keyboard.press("Shift+Home");
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
  await page.getByRole("button", { name: "Ask AI" }).click();
  await page.getByText("Improve writing").click();
  expect((await response).headers()["access-control-expose-headers"]).toMatch(/X-Blockcn-Stream/i);
  await expect(page.getByText("Response was cut off — accept anyway?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept anyway" })).toBeVisible();
  await expect(page.getByText("A partial rewrite that")).toBeVisible();
  // The trailer is parsed, never shown as text.
  await expect(page.getByText("BLOCKCN_ERROR")).toHaveCount(0);
});
