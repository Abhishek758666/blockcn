import { expect, test, type Page } from "@playwright/test";
import { editor, emptyDocument } from "./helpers";

const FIXED = "2026-01-15T12:00:00.000Z";

/** Fonts loaded, motion off, caret hidden, and Date.now pinned. */
async function freeze(page: Page, theme: "light" | "dark") {
  await page.addInitScript(
    ({ theme, fixed }) => {
      localStorage.setItem("theme", theme);
      const at = Date.parse(fixed);
      Date.now = () => at;
      const style = document.createElement("style");
      style.textContent =
        "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}";
      document.documentElement.append(style);
    },
    { theme, fixed: FIXED },
  );
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
}

async function openGallery(page: Page, theme: "light" | "dark", url = "/") {
  await freeze(page, theme);
  await page.goto(url);
  await expect(editor(page)).toContainText(/Welcome to blockcn/i);
  const math = page.locator(".tiptap-mathematics-render").first();
  await math.scrollIntoViewIfNeeded();
  await expect(page.locator(".katex").first()).toBeVisible();
  // The first image is the playground cover; the last one is the starter media example.
  const image = page.locator(".image-block").last();
  await image.scrollIntoViewIfNeeded();
  await expect(image.locator("img")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const root = page.locator("html");
  if (theme === "dark") await expect(root).toHaveClass(/\bdark\b/);
  else await expect(root).not.toHaveClass(/\bdark\b/);
}

/**
 * The edge of a masked media block can land a pixel apart between runs (its lazily
 * mounted content settles at a fractional height). A whole-document shot allows that
 * many pixels; a real layout change moves far more.
 */
const DOCUMENT_JITTER = 64;

const emoji = (page: Page) => page.locator(".callout-emoji");

/** Third-party players and the drawing canvas repaint between runs. */
function galleryMask(page: Page) {
  return [emoji(page), page.locator(".video-block"), page.locator(".excalidraw-block"), page.locator("audio"), page.locator("[data-embed-frame]")];
}

test("the demo document, light", async ({ page }) => {
  await openGallery(page, "light");
  await expect(page.locator("[data-editor-frame]")).toHaveScreenshot("demo-light.png", { mask: galleryMask(page), maxDiffPixels: DOCUMENT_JITTER });
});

test("the demo document, dark", async ({ page }) => {
  await openGallery(page, "dark");
  await expect(page.locator("[data-editor-frame]")).toHaveScreenshot("demo-dark.png", { mask: galleryMask(page), maxDiffPixels: DOCUMENT_JITTER });
});

test("the demo document, right to left", async ({ page }) => {
  await openGallery(page, "light", "/?dir=rtl");
  await expect(page.locator("[data-editor-frame]")).toHaveScreenshot("demo-rtl.png", { mask: galleryMask(page), maxDiffPixels: DOCUMENT_JITTER });
});

test.describe("mobile width", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test("the demo document at 360px", async ({ page }) => {
    await openGallery(page, "light");
    await expect(page.locator("[data-editor-frame]")).toHaveScreenshot("demo-mobile.png", { mask: galleryMask(page), maxDiffPixels: DOCUMENT_JITTER });
  });
});

test("each block type in the starter document", async ({ page }) => {
  await openGallery(page, "light");
  const surface = editor(page);
  const blocks: Array<[string, string]> = [
    ["heading-1", "h1"],
    ["paragraph", "p"],
    ["heading-2", "h2"],
    ["heading-3", "h3"],
    ["heading-4", "h4"],
    ["aligned", "p"],
    ["bullet-list", "ul:not([data-type='taskList'])"],
    ["ordered-list", "ol"],
    ["task-list", "ul[data-type='taskList']"],
    ["callout", ".callout"],
    ["toggle", "[data-toggle]"],
    ["quote", "blockquote"],
    ["code", ".code-block"],
    ["divider", "hr"],
    ["inline-math", "p:has(.tiptap-mathematics-render)"],
    ["block-math", ".block-math-inner"],
    ["columns", ".columns"],
    ["mention", ".mention"],
    ["table", "table"],
    ["image", ".image-block"],
    ["video", ".video-block"],
    ["audio", ".audio-block, audio"],
    ["file", ".file-block"],
    ["link-block", ".link-block"],
    ["embed", "[data-embed-frame]"],
    ["whiteboard", ".excalidraw-block"],
  ];
  for (const [name, selector] of blocks) {
    const block =
      name === "aligned" ? surface.locator("p", { hasText: "Centered paragraph" }) : surface.locator(selector).first();
    await block.scrollIntoViewIfNeeded();
    await expect(block).toBeVisible();
    if (name === "image") {
      const img = block.locator("img");
      await expect(img).toBeVisible();
      await expect(img).toHaveJSProperty("complete", true);
    }
    // Players, the drawing surface, and the embedded map load or repaint; the full-page shots mask them.
    if (name === "video" || name === "audio" || name === "whiteboard" || name === "embed") continue;
    await expect(block).toHaveScreenshot(`block-${name}.png`, {
      mask: name === "callout" ? [emoji(page)] : [],
    });
  }
});

test("the formatting toolbar open", async ({ page }) => {
  await freeze(page, "light");
  await emptyDocument(page);
  await page.keyboard.type("Hello");
  await page.keyboard.press("Shift+Home");
  const toolbar = page.getByRole("toolbar", { name: "Formatting" });
  await expect(toolbar).toBeVisible();
  await expect(toolbar).toHaveScreenshot("toolbar-formatting.png");
});

test("the slash menu open", async ({ page }) => {
  await freeze(page, "light");
  await emptyDocument(page);
  await page.keyboard.type("/");
  const menu = page.locator("[cmdk-root]");
  await expect(menu).toBeVisible();
  await expect(menu).toHaveScreenshot("menu-slash.png");
});

test("the side menu open", async ({ page }) => {
  await freeze(page, "light");
  await emptyDocument(page);
  await page.keyboard.type("Alpha");
  await page.keyboard.press("ControlOrMeta+/");
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(menu).toHaveScreenshot("menu-side.png");
});

test("a table row grip's menu open", async ({ page }) => {
  await freeze(page, "light");
  await emptyDocument(page);
  await editor(page).locator("p").click();
  await page.keyboard.type("/table");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Alt+F10");
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: "Row options" });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveScreenshot("menu-table-row.png");
});
