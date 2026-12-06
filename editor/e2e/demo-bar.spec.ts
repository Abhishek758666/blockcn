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

  await settings.getByRole("button", { name: "English" }).click();
  await page.getByRole("menuitemradio", { name: "Deutsch" }).click();
  await expect(editor(page)).toHaveAttribute("aria-label", "Texteditor");

  for (const name of ["Media", "Whiteboard", "AI", "Columns", "Math", "Mentions", "Contents", "Comments", "Versions", "Suggestions", "Table"]) {
    const toggle = settings.getByRole("switch", { name, exact: true });
    await toggle.click();
    await expect(editor(page)).toContainText(/Welcome to blockcn/i);
    await expect(toggle).toHaveAttribute("aria-checked", "false");
  }

  await settings.getByRole("button", { name: "Read-only" }).click();
  await expect(editor(page)).toHaveAttribute("contenteditable", "false");

  await settings.getByRole("button", { name: "Start a room" }).click();
  await expect(page).toHaveURL(/room=/);
  await expect(editor(page)).toBeVisible();
  await expect(page.getByText(/Room:/)).toBeVisible();

  expect(errors).toEqual([]);
});
