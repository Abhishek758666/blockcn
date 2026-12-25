import { expect, test, type ConsoleMessage, type Page } from "@playwright/test";

const editor = (page: Page) => page.locator(".ProseMirror").first();

function watchErrors(page: Page) {
  const errors: string[] = [];
  const keep = (text: string) => {
    if (/favicon|Download the React DevTools/i.test(text)) return;
    errors.push(text);
  };
  page.on("console", (message: ConsoleMessage) => {
    if (message.type() === "error") keep(message.text());
  });
  page.on("pageerror", (error) => keep(error.message));
  return errors;
}

test("every demo toggle renders without console errors", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(editor(page)).toContainText(/Welcome to blockcn/i);

  const settings = page.getByRole("group", { name: "Demo settings" });
  const rtl = settings.getByRole("switch", { name: "Right to left", exact: true });
  await rtl.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/dir=rtl/);
  await expect(page.locator("[data-editor-frame]")).toHaveAttribute("dir", "rtl");

  // The playground has no language menu; a sample locale comes from `?lang=`.
  const url = new URL(page.url());
  url.searchParams.set("lang", "de");
  await page.goto(url.toString());
  await expect(editor(page)).toHaveAttribute("aria-label", "Texteditor");

  for (const name of ["Media", "Whiteboard", "AI", "Columns", "Math", "Mentions", "Contents", "Comments", "Versions", "Suggestions", "Table"]) {
    const toggle = settings.getByRole("switch", { name, exact: true });
    await toggle.click();
    await expect(editor(page)).toContainText(/Welcome to blockcn/i);
    await expect(toggle).toHaveAttribute("aria-checked", "false");
  }

  // Viewing in the mode menu is the read-only link.
  await page.getByRole("button", { name: /^Editing mode:/ }).click();
  await page.getByRole("menuitemradio", { name: "Ansehen" }).click();
  await expect(page).toHaveURL(/readonly=1/);
  await expect(editor(page)).toHaveAttribute("contenteditable", "false");

  await page.getByRole("button", { name: "Start a room" }).click();
  await expect(page).toHaveURL(/room=/);
  await expect(editor(page)).toBeVisible();
  await expect(page.getByText(/Room:/)).toBeVisible();

  expect(errors).toEqual([]);
});

test("embedded docs preview shows an editable document without playground panels", async ({ page }) => {
  await page.goto("/?embed=1&addons=comments,suggestions");
  await expect(editor(page)).toBeEditable();
  await expect(page.locator("aside, [data-playground-header]")).toHaveCount(0);

  await page.goto("/?addons=comments,suggestions");
  await expect(page.locator("[data-playground-header]")).toBeVisible();
  await expect(page.locator("aside:has(+ main), main + aside")).toHaveCount(2);
});
