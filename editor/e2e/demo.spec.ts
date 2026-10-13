import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { COLLAB_SECRET } from "../playwright.config";

// A 1×1 transparent PNG.
const PNG = [
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137,
  0, 0, 0, 13, 73, 68, 65, 84, 120, 156, 99, 248, 15, 4, 0, 9, 251, 3, 253, 227, 85, 242, 156, 0, 0, 0, 0, 73, 69, 78,
  68, 174, 66, 96, 130,
];

const editor = (page: Page) => page.locator(".ProseMirror").first();

/** Starts from an empty document in the local demo. */
async function emptyDocument(page: Page, url = "/") {
  await page.goto(url);
  const surface = editor(page);
  await expect(surface).toBeVisible();
  // Wait until the starter document is actually in the editor. Clearing before
  // it lands lets a later setContent restore it, and a click in the middle of
  // that text inserts "/" as a character instead of opening the slash menu.
  await expect(surface).toContainText("Node gallery");
  await surface.locator("h1").first().click();
  // The first Select-all selects the current block; the second selects every block.
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await expect(surface).not.toContainText("Node gallery");
}

/** Drops a file on the editor, the way a browser drag-and-drop would. */
async function dropFile(page: Page, name: string, type: string, bytes: number[]) {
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

test("a callout emoji search finds an emoji outside the starter set", async ({ page }) => {
  await page.goto("/");
  await expect(editor(page)).toBeVisible();
  await page.locator(".callout-emoji summary").click();
  await page.getByRole("searchbox", { name: "Search emoji" }).fill("pizza");
  await page.getByRole("option", { name: "pizza", exact: true }).click();
  await expect(page.locator(".callout-emoji summary")).toHaveText("🍕");
});

test("typing # and a space makes a heading, and undo restores the shortcut", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("# ");
  await expect(editor(page).locator("h1")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor(page).locator("p").first()).toHaveText("# ");
});

test("a paragraph can be dragged from a column into a toggle", async ({ page }) => {
  await page.goto("/");
  const left = editor(page).locator(".node-column").first().locator("p").first();
  await left.scrollIntoViewIfNeeded();
  const before = (await left.innerText()).trim();
  await left.hover();
  const handle = page.locator(".drag-handle");
  await expect(handle).toHaveCSS("opacity", "1");
  await handle.dragTo(page.locator("[data-toggle] .toggle-body"), { force: true });
  await expect(page.locator("[data-toggle]")).toContainText(before);
});

test("type, run a slash command, and format text", async ({ page }) => {
  await emptyDocument(page);
  await page.keyboard.type("/heading");
  await expect(page.locator("[cmdk-root]")).toBeVisible();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Release notes");
  await expect(editor(page).locator("h1")).toHaveText("Release notes");

  await page.keyboard.press("Enter");
  await page.keyboard.type("Bold move");
  await page.keyboard.press("Shift+Home");
  // ProseMirror picks up a native selection change asynchronously; the
  // toolbar appears once it has, so the shortcut applies to the selection.
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+b");
  await expect(editor(page).locator("p strong")).toHaveText("Bold move");
});

test("dropping an image uploads it to the server", async ({ page }) => {
  await emptyDocument(page);
  await dropFile(page, "dot.png", "image/png", PNG);
  const image = editor(page).locator("img");
  await expect(image).toHaveAttribute("src", /localhost:8011\/uploads\/[0-9a-f-]+\.png$/);
});

test("a failed upload is shown on the block with Retry", async ({ page }) => {
  await page.route("**/api/upload", (route) => route.fulfill({ status: 507, json: { error: "Upload storage is full." } }));
  await emptyDocument(page);
  await dropFile(page, "dot.png", "image/png", PNG);
  await expect(page.getByText("Upload storage is full.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove" })).toBeVisible();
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

test("collaboration: seeded once, edits sync, read-only can't edit or resize columns", async ({ browser }) => {
  const room = `e2e-${Date.now()}`;
  const [a, b] = await Promise.all([browser.newContext(), browser.newContext()]);
  const [pageA, pageB] = await Promise.all([a.newPage(), b.newPage()]);
  // Both open the brand-new room at the same time.
  await Promise.all([pageA.goto(`/?room=${room}`), pageB.goto(`/?room=${room}`)]);
  for (const page of [pageA, pageB]) {
    await expect(editor(page).locator("h1", { hasText: "Node gallery" })).toHaveCount(1);
  }
  await pageA.waitForTimeout(500);
  for (const page of [pageA, pageB]) {
    await expect(editor(page).locator("h1", { hasText: "Node gallery" })).toHaveCount(1);
  }

  await editor(pageA).locator("h1").first().click();
  await pageA.keyboard.press("End");
  await pageA.keyboard.type(" (edited by A)");
  // Remote carets render their user's name inside the text, so match the start.
  await expect(editor(pageB).locator("h1").first()).toHaveText(/^Node gallery \(edited by A\)/);

  const token = execFileSync(
    "pnpm",
    ["exec", "tsx", "src/collab-token.ts", "--room", room, "--permission", "read"],
    { cwd: path.resolve(import.meta.dirname, "../../server"), env: { ...process.env, COLLAB_SECRET }, encoding: "utf8" },
  )
    .trim()
    .split("\n")
    .pop()!;
  const reader = await (await browser.newContext()).newPage();
  await reader.goto(`/?room=${room}&token=${token}`);
  await expect(reader.getByText("Read-only")).toBeVisible();
  await expect(editor(reader)).toHaveAttribute("contenteditable", "false");
  await expect(editor(reader).locator(".columns")).toHaveCount(1);
  await expect(reader.locator(".columns-toolbar")).toHaveCount(0);
  await expect(reader.locator(".column-resize")).toHaveCount(0);
  // The token is gone from the address bar.
  expect(reader.url()).not.toContain("token=");
  // And the reader still receives edits.
  await pageA.keyboard.type("!");
  await expect(editor(reader).locator("h1").first()).toHaveText(/^Node gallery \(edited by A\)!/);
});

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

test("Ask AI against the real server, cross-origin: a provider cut off mid-stream is shown as cut off", async ({ page }) => {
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

test("?dir=rtl lays the editor out right to left", async ({ page }) => {
  await page.goto("/?dir=rtl");
  const frame = page.locator("[data-editor-frame]");
  await expect(frame).toHaveAttribute("dir", "rtl");
  const padding = await frame.evaluate((element) => {
    const style = getComputedStyle(element);
    return { left: style.paddingLeft, right: style.paddingRight };
  });
  expect(padding).toEqual({ left: "0px", right: "56px" });

  // The block handle appears on the right of the hovered block.
  const paragraph = editor(page).locator("p").nth(1);
  const handle = page.locator(".drag-handle").first();
  // The drag handle chunk loads after first paint. Move across two blocks so
  // the plugin positions the handle after it has attached.
  await editor(page).locator("p").nth(2).hover();
  await paragraph.hover();
  await expect(handle).toHaveCSS("opacity", "1");
  await expect.poll(async () => {
    const [handleBox, blockBox] = [await handle.boundingBox(), await paragraph.boundingBox()];
    if (!handleBox || !blockBox) return 0;
    return handleBox.x - (blockBox.x + blockBox.width);
  }).toBeGreaterThan(-4);
});

test("ambiguous markdown paste can be converted, and undo restores the plain text", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await emptyDocument(page);
  const groceries = "Groceries:\n- note: remember milk\n- eggs";
  await page.evaluate((text) => navigator.clipboard.writeText(text), groceries);
  await editor(page).click();
  await page.keyboard.press("Control+v");

  const live = page.locator("[data-markdown-paste-live]");
  await expect(live).toHaveText("Pasted as plain text. Paste as Markdown.");
  await expect(editor(page).locator("li")).toHaveCount(0);
  await expect(editor(page)).toContainText("remember milk");

  const convert = page.getByRole("button", { name: "Paste as Markdown" });
  await expect(convert).toBeVisible();
  await convert.focus();
  await convert.click();
  await expect(editor(page).locator("li")).toHaveCount(2);
  await expect(live).toHaveText("");

  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor(page).locator("li")).toHaveCount(0);
  await expect(editor(page)).toContainText("remember milk");
  await expect(editor(page)).toContainText("- note: remember milk");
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

test("the table toolbar is keyboard reachable", async ({ page }) => {
  await emptyDocument(page);
  // Click the empty paragraph. The editor is at least 70vh, so a click on
  // .ProseMirror itself lands in the padding, not in the text.
  await editor(page).locator("p").click();
  await page.keyboard.type("/");
  await expect(page.locator("[cmdk-root]")).toBeVisible();
  await page.keyboard.type("table");
  await page.getByText("Insert a table").click();
  const table = editor(page).locator("table");
  await expect(table).toBeVisible();
  await expect(table.locator("th").first()).toBeVisible();
  const toolbar = page.getByRole("toolbar", { name: "Table" });
  await toolbar.getByRole("button").first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(toolbar.getByRole("button").nth(1)).toBeFocused();
  await toolbar.getByRole("button", { name: "Header row" }).click();
  await expect(table.locator("th")).toHaveCount(0);
  await toolbar.getByRole("button", { name: "Cell background", exact: true }).click();
  await expect(table.locator("[style*='background']").first()).toBeVisible();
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

test.describe("phone", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test("the touch handle menu moves a block up", async ({ page }) => {
    await emptyDocument(page);
    await page.keyboard.type("Alpha");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Beta");
    await page.getByRole("button", { name: "Open block menu / drag to reorder" }).click();
    const moveUp = page.getByRole("menuitem", { name: /Move up/ });
    await expect(moveUp).toContainText("ArrowUp");
    await expect(page.getByRole("menuitem", { name: /Move down/ })).toBeDisabled();
    await moveUp.click();
    await expect(editor(page).locator("p")).toHaveText(["Beta", "Alpha"]);
  });

  test("no horizontal page scroll at 360px, and columns sit side by side", async ({ page }) => {
    await page.goto("/");
    await expect(editor(page)).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const columns = editor(page).locator(".node-column");
    await expect(columns).toHaveCount(2);
    const [left, right] = [await columns.nth(0).boundingBox(), await columns.nth(1).boundingBox()];
    expect(Math.abs(left!.y - right!.y)).toBeLessThan(2);
    expect(right!.x).toBeGreaterThan(left!.x);
  });
});
