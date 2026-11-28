import type { JSONContent } from "@tiptap/core";
import { PRINT_DOCUMENT_CSS } from "./docx/printDocument";
import { escapeHtml } from "./html";

/** Editing controls that never belong in an exported file. Components can also mark any element `data-export="hide"`. */
const EDITING_CHROME = [
  "[data-export='hide']",
  ".column-resize",
  ".columns-toolbar",
  ".columns-drop-indicator",
  ".table-grip",
  ".table-add",
  ".table-drop-line",
  ".column-resize-handle",
  ".table-rail",
  ".drag-handle",
  ".ProseMirror-gapcursor",
  ".ProseMirror-dropcursor",
  ".notion-dropcursor",
  ".collaboration-cursor__caret",
  ".collaboration-cursor__label",
  ".ProseMirror-yjs-cursor",
  "button.cursor-ew-resize",
].join(",");

/** Attributes that only make sense while editing. */
const EDITING_ATTRIBUTES = ["contenteditable", "draggable", "data-placeholder", "tabindex", "aria-pressed", "aria-expanded", "aria-haspopup", "aria-controls"];

export interface EditorSnapshotOptions {
  title: string;
  dir?: "ltr" | "rtl";
  lang?: string;
  /**
   * HTML for a block the editor has not painted yet: a heavy view below the
   * fold is still its placeholder. Return null to keep the placeholder.
   */
  renderNode?: (node: JSONContent, inline: boolean) => Promise<string | null>;
  /**
   * Blocks always taken from `renderNode`, painted or not: a whiteboard, whose
   * painted form is live canvases and editing toolbars.
   */
  alwaysRender?: (node: JSONContent) => boolean;
}

interface ViewDescLike {
  dom?: Node;
  node?: { isInline: boolean; toJSON(): JSONContent };
}

/** The ProseMirror node view whose root is `element`, if any. */
function viewDescOf(element: Element): ViewDescLike | null {
  const desc = (element as Element & { pmViewDesc?: ViewDescLike }).pmViewDesc;
  return desc?.node && desc.dom === element ? desc : null;
}

/** Node views that still show a placeholder: lazily mounted media, math, and drawings. */
function unpaintedViews(
  root: HTMLElement,
  alwaysRender?: (node: JSONContent) => boolean,
): { element: HTMLElement; node: JSONContent; inline: boolean }[] {
  const found = new Map<HTMLElement, ViewDescLike>();
  if (alwaysRender) {
    for (const element of root.querySelectorAll<HTMLElement>("*")) {
      const desc = viewDescOf(element);
      if (desc && alwaysRender(desc.node!.toJSON())) found.set(element, desc);
    }
  }
  for (const placeholder of root.querySelectorAll("[data-lazy-mount='placeholder'], [data-katex-pending]")) {
    let element: Element | null = placeholder;
    while (element && element !== root) {
      const desc = viewDescOf(element);
      if (desc) {
        found.set(element as HTMLElement, desc);
        break;
      }
      element = element.parentElement;
    }
  }
  return [...found].map(([element, desc]) => ({ element, node: desc.node!.toJSON(), inline: desc.node!.isInline }));
}

function absoluteUrl(value: string, base: string): string {
  if (/^(data:|blob:|#|[a-z][a-z0-9+.-]*:\/\/)/i.test(value)) return value;
  try {
    return new URL(value, base).href;
  } catch {
    return value;
  }
}

/** `url(...)` in a rule, made absolute against its stylesheet, so fonts and images still load from a downloaded file. */
function absoluteCssUrls(cssText: string, base: string): string {
  return cssText.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (_match, quote: string, value: string) => {
    return `url(${quote}${absoluteUrl(value.trim(), base)}${quote})`;
  });
}

/** Pseudo-classes and elements that depend on interaction or are generated; dropped before matching a selector. */
const DYNAMIC_PSEUDO =
  /::?(?:hover|focus|focus-visible|focus-within|active|visited|target|before|after|placeholder|selection|marker|backdrop|first-letter|first-line|file-selector-button|placeholder-shown|-webkit-[a-z-]+|-moz-[a-z-]+)(?![a-z-])/gi;

/** Whether a style rule can apply to the exported page. Unknown or unparsable selectors are kept. */
function selectorMatches(doc: Document, selectorText: string): boolean {
  // State the file's script changes later (a toggle opening or closing).
  if (selectorText.includes("[data-open")) return true;
  // Dropping a pseudo can leave an empty compound (`:hover > a` → `> a`); fill those with `*`.
  const selector = selectorText
    .replace(DYNAMIC_PSEUDO, "")
    .replace(/:not\(\s*\)/g, "")
    .replace(/\(\s*\)/g, "(*)")
    .replace(/(^|,|\()\s*(?=[>+~])/g, "$1*")
    .replace(/([>+~])\s*(?=$|,|\))/g, "$1*")
    .replace(/(^|,|\()\s*(?=$|,|\))/g, "$1*");
  if (!selector.trim()) return true;
  try {
    return doc.querySelector(selector) != null;
  } catch {
    return true;
  }
}

const FONT_FACE_MARK = "/*blockcn-font-face:";

/** An @font-face rule met while collecting, filled in once its font is fetched. */
interface FontFaceEntry {
  rule: CSSFontFaceRule;
  base: string;
}

/** CSS text for the rules that can style `doc`, keeping at-rules that hold any such rule. */
function usedCss(rules: CSSRuleList, doc: Document, base: string, fontFaces: FontFaceEntry[]): string[] {
  const kept: string[] = [];
  for (const rule of rules) {
    try {
      if (typeof CSSStyleRule !== "undefined" && rule instanceof CSSStyleRule) {
        if (selectorMatches(doc, rule.selectorText)) kept.push(absoluteCssUrls(rule.cssText, base));
        continue;
      }
      // @media, @supports, @layer blocks, @container: keep the wrapper only if something inside survives.
      const keyframes = typeof CSSKeyframesRule !== "undefined" && rule instanceof CSSKeyframesRule;
      if ("cssRules" in rule && rule.cssRules && !keyframes) {
        const inner = usedCss(rule.cssRules as CSSRuleList, doc, base, fontFaces);
        if (!inner.length) continue;
        const text = rule.cssText;
        const head = text.slice(0, text.indexOf("{"));
        kept.push(`${head}{\n${inner.join("\n")}\n}`);
        continue;
      }
      if (typeof CSSFontFaceRule !== "undefined" && rule instanceof CSSFontFaceRule) {
        kept.push(FONT_FACE_MARK + fontFaces.push({ rule, base }) + "}");
        continue;
      }
      // @keyframes, @property, @layer statements, @page, and the rest.
      kept.push(absoluteCssUrls(rule.cssText, base));
    } catch {
      // A single unreadable rule should not drop the rest of the sheet.
    }
  }
  return kept;
}

const MAX_FONT_BYTES = 400_000;

const normalize = (value: string) => value.replace(/["'\s]/g, "").toLowerCase();

/** Whether the page has loaded this face: the editor used it, so the file should carry it. */
function faceLoaded(rule: CSSFontFaceRule): boolean {
  if (typeof document.fonts === "undefined") return false;
  const family = normalize(rule.style.getPropertyValue("font-family"));
  const range = normalize(rule.style.getPropertyValue("unicode-range") || "U+0-10FFFF");
  for (const face of document.fonts) {
    if (face.status !== "loaded" || normalize(face.family) !== family) continue;
    if (normalize(face.unicodeRange || "U+0-10FFFF") !== range) continue;
    return true;
  }
  return false;
}

/**
 * A loaded face with its font file inside, so a downloaded file shows the editor's
 * font without asking another origin (a page opened from disk can't load cross-origin
 * fonts). Other faces keep absolute links.
 */
async function fontFaceCss({ rule, base }: FontFaceEntry): Promise<string> {
  const linked = absoluteCssUrls(rule.cssText, base);
  if (!faceLoaded(rule)) return linked;
  const src = rule.style.getPropertyValue("src");
  const urls = [...src.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)\s*(?:format\(\s*["']?([^"')]+)["']?\s*\))?/g)];
  const pick = urls.find((match) => /woff2/i.test(match[2] ?? match[1] ?? "")) ?? urls[0];
  if (!pick?.[1]) return linked;
  try {
    const response = await fetch(absoluteUrl(pick[1], base));
    if (!response.ok) return linked;
    const blob = await response.blob();
    if (blob.size > MAX_FONT_BYTES) return linked;
    const data = await readAsDataUrl(blob);
    const format = pick[2] ? ` format("${pick[2]}")` : "";
    return linked.replace(/src\s*:[^;}]+/, `src: url("${data}")${format}`);
  } catch {
    return linked;
  }
}

/** The page's CSS that applies to `doc`, so the file looks like the editor without the whole app's stylesheet. */
async function collectPageCss(doc: Document): Promise<string> {
  const fontFaces: FontFaceEntry[] = [];
  const chunks: string[] = [];
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    chunks.push(...usedCss(rules, doc, sheet.href ?? document.baseURI, fontFaces));
  }
  const faces = await Promise.all(fontFaces.map(fontFaceCss));
  const css = chunks.join("\n").replace(/\/\*blockcn-font-face:(\d+)\}/g, (_match, index: string) => faces[Number(index) - 1] ?? "");
  return css.replace(/<\/style/gi, "<\\/style");
}

/** Math painted for the export has not been laid out yet; load KaTeX's main faces so they are embedded too. */
async function loadMathFonts(copy: HTMLElement) {
  if (typeof document.fonts === "undefined" || !copy.querySelector(".katex")) return;
  await Promise.all(
    ["1em KaTeX_Main", "italic 1em KaTeX_Math"].map((font) => document.fonts.load(font).catch(() => [])),
  );
}

function paintedBackground(start: Element): string {
  let node: Element | null = start;
  while (node) {
    const color = getComputedStyle(node).backgroundColor;
    if (color && color !== "transparent" && color !== "rgba(0, 0, 0, 0)") return color;
    node = node.parentElement;
  }
  return "canvas";
}

function replaceCanvases(live: HTMLElement, copy: HTMLElement) {
  const sources = [...live.querySelectorAll("canvas")];
  [...copy.querySelectorAll("canvas")].forEach((canvas, index) => {
    const source = sources[index];
    let url = "";
    if (source && typeof source.toDataURL === "function") {
      try {
        url = source.toDataURL("image/png");
      } catch {
        url = "";
      }
    }
    if (!url || url === "data:,") {
      canvas.remove();
      return;
    }
    const image = document.createElement("img");
    image.src = url;
    image.alt = "";
    image.style.width = "100%";
    image.style.height = "auto";
    canvas.replaceWith(image);
  });
}

async function readAsDataUrl(blob: Blob): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Keeps pictures inside the downloaded file. Remote URLs stay as absolute links. */
async function inlineLocalMedia(root: HTMLElement) {
  const origin = location.origin;
  for (const element of root.querySelectorAll("video[src], audio[src], source[src], iframe[src], a[href]")) {
    const attr = element.hasAttribute("href") ? "href" : "src";
    const value = element.getAttribute(attr);
    if (value) element.setAttribute(attr, absoluteUrl(value, location.href));
  }
  const images = [...root.querySelectorAll("img")];
  await Promise.all(
    images.map(async (image) => {
      const src = image.getAttribute("src");
      if (!src || src.startsWith("data:")) return;
      const absolute = absoluteUrl(src, location.href);
      const local = absolute.startsWith("blob:") || (origin !== "null" && absolute.startsWith(origin));
      if (!local) {
        image.setAttribute("src", absolute);
        return;
      }
      try {
        const response = await fetch(absolute);
        if (!response.ok) return;
        const blob = await response.blob();
        if (!blob.type.startsWith("image/") || blob.size > 4_000_000) {
          image.setAttribute("src", absolute);
          return;
        }
        const data = await readAsDataUrl(blob);
        if (data) image.setAttribute("src", data);
      } catch {
        image.setAttribute("src", absolute);
      }
    }),
  );
}

/** A span with the element's class and style, so it looks the same but does nothing. */
function inertCopy(element: HTMLElement, text?: string): HTMLSpanElement {
  const span = element.ownerDocument.createElement("span");
  for (const name of ["class", "style", "dir", "data-color", "data-type"]) {
    const value = element.getAttribute(name);
    if (value != null) span.setAttribute(name, value);
  }
  if (text != null) span.textContent = text;
  else span.append(...element.childNodes);
  return span;
}

/**
 * Removes editing chrome and makes what is left static: buttons become spans
 * (a callout's emoji and a page link's title are inside buttons), filled-in
 * fields become their text, and checkboxes are disabled. A toggle keeps its
 * arrow, which the file's script opens and closes.
 */
function stripEditingChrome(root: HTMLElement) {
  root.querySelectorAll(EDITING_CHROME).forEach((node) => node.remove());
  root.querySelectorAll("script, template").forEach((node) => node.remove());
  root.classList.remove("ProseMirror-focused");
  root.querySelectorAll(".ProseMirror-selectednode, .is-selected, .selectedCell").forEach((node) => {
    node.classList.remove("ProseMirror-selectednode", "is-selected", "selectedCell", "ring-2", "ring-ring", "ring-offset-2");
  });
  // The empty line's "Type / for commands" hint is drawn from these by the editor's CSS.
  root.querySelectorAll(".is-empty, .is-editor-empty").forEach((node) => {
    node.classList.remove("is-empty", "is-editor-empty");
  });
  root.querySelectorAll<HTMLElement>("select").forEach((node) => node.remove());
  root.querySelectorAll<HTMLInputElement>("input").forEach((input) => {
    if (input.type === "checkbox" || input.type === "radio") {
      input.setAttribute("disabled", "");
      if (input.checked) input.setAttribute("checked", "");
      return;
    }
    if (input.value) input.replaceWith(inertCopy(input, input.value));
    else input.remove();
  });
  root.querySelectorAll<HTMLTextAreaElement>("textarea").forEach((area) => {
    if (area.value) area.replaceWith(inertCopy(area, area.value));
    else area.remove();
  });
  // Innermost first, so a button inside a button is handled before its parent moves the children.
  // A toggle's arrow stays a button: the file's own script opens and closes the toggle.
  [...root.querySelectorAll<HTMLElement>("button:not(.toggle-chevron)")].reverse().forEach((button) => {
    if (!button.textContent?.trim() && !button.querySelector("img, svg, video, picture")) {
      button.remove();
      return;
    }
    button.replaceWith(inertCopy(button));
  });
  for (const element of [root, ...root.querySelectorAll<HTMLElement>("*")]) {
    for (const attr of [...element.attributes]) {
      if (attr.name.startsWith("on") || EDITING_ATTRIBUTES.includes(attr.name)) element.removeAttribute(attr.name);
    }
  }
}

const YOUTUBE_EMBED = /^https?:\/\/(?:www\.)?(?:youtube(?:-nocookie)?\.com)\/embed\/([\w-]{6,})/i;

/**
 * YouTube refuses to play an embed on a page opened from disk, and a printed
 * iframe is blank. A YouTube video becomes its thumbnail, linking to the video.
 */
function linkVideos(root: HTMLElement) {
  for (const frame of [...root.querySelectorAll<HTMLIFrameElement>("iframe[src]")]) {
    const id = YOUTUBE_EMBED.exec(frame.getAttribute("src") ?? "")?.[1];
    if (!id) continue;
    const doc = root.ownerDocument;
    const link = doc.createElement("a");
    link.href = `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "blockcn-export-video";
    link.setAttribute("aria-label", frame.title || "Play video on YouTube");
    const image = doc.createElement("img");
    image.src = `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
    image.alt = frame.title || "Video";
    const play = doc.createElement("span");
    play.className = "blockcn-export-play";
    play.setAttribute("aria-hidden", "true");
    link.append(image, play);
    frame.replaceWith(link);
  }
}

/** Opens and closes toggles in the downloaded file. Inline, so it needs nothing else. */
const TOGGLE_SCRIPT = `document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".toggle-chevron");if(!b)return;var t=b.closest(".toggle");if(!t)return;var open=t.getAttribute("data-open")!=="true";t.setAttribute("data-open",open?"true":"false");b.setAttribute("aria-expanded",String(open));});document.querySelectorAll(".toggle-chevron").forEach(function(b){var t=b.closest(".toggle");b.setAttribute("aria-expanded",String(!t||t.getAttribute("data-open")==="true"));});`;

/** Puts the HTML of each unpainted block in place of its placeholder in `copy`. */
async function paintPlaceholders(
  copy: HTMLElement,
  pending: { node: JSONContent; inline: boolean }[],
  render: NonNullable<EditorSnapshotOptions["renderNode"]>,
) {
  await Promise.all(
    pending.map(async ({ node, inline }, index) => {
      const target = copy.querySelector(`[data-export-swap="${index}"]`);
      if (!target) return;
      let html: string | null = null;
      try {
        html = await render(node, inline);
      } catch (error) {
        console.error("Export could not render a block", error);
      }
      if (html == null) {
        target.removeAttribute("data-export-swap");
        return;
      }
      const wrapper = copy.ownerDocument.createElement(inline ? "span" : "div");
      wrapper.className = "blockcn-export-static";
      wrapper.innerHTML = html;
      target.replaceWith(wrapper);
    }),
  );
}

/**
 * A standalone HTML document of the editor as it is painted: the live DOM,
 * the page's styles that apply to it, and the current theme. HTML download
 * and PDF print both use this so the file matches the editor instead of a
 * separate stylesheet. Blocks still waiting to load (below the fold) are
 * rendered with `renderNode`.
 */
export async function snapshotEditorDocument(root: HTMLElement, options: EditorSnapshotOptions): Promise<string> {
  const pending = options.renderNode ? unpaintedViews(root, options.alwaysRender) : [];
  pending.forEach(({ element }, index) => element.setAttribute("data-export-swap", String(index)));
  let copy: HTMLElement;
  try {
    copy = root.cloneNode(true) as HTMLElement;
  } finally {
    pending.forEach(({ element }) => element.removeAttribute("data-export-swap"));
  }
  replaceCanvases(root, copy);
  if (options.renderNode && pending.length) await paintPlaceholders(copy, pending, options.renderNode);
  stripEditingChrome(copy);
  linkVideos(copy);
  await inlineLocalMedia(copy);

  const computed = getComputedStyle(root);
  const width = Math.max(0, Math.round(root.getBoundingClientRect().width));
  const pageWidth = width > 0 ? width : 720;
  const background = paintedBackground(root);
  const lang = options.lang || document.documentElement.lang || "en";
  const dir = options.dir ?? (root.dir === "rtl" || document.documentElement.dir === "rtl" ? "rtl" : "ltr");
  const themeClass = document.documentElement.className;
  const themeStyle = document.documentElement.getAttribute("style");

  const pageCss = `
${PRINT_DOCUMENT_CSS}
.blockcn-export-page{box-sizing:border-box;width:min(100%,${pageWidth}px);margin-inline:auto;padding-block:2rem 4rem;background:${background};color:${computed.color};font-family:${computed.fontFamily};font-size:${computed.fontSize};line-height:${computed.lineHeight}}
.blockcn-export-page .blockcn-editor{min-height:0 !important;outline:none}
.blockcn-export-page .ProseMirror-selectednode::before{display:none !important}
.blockcn-export-page .blockcn-export-static img,.blockcn-export-page .blockcn-export-static video,.blockcn-export-page .blockcn-export-static iframe{max-width:100%}
.blockcn-export-video{position:relative;display:block;width:100%;aspect-ratio:16/9;overflow:hidden;border-radius:8px;background:#000}
.blockcn-export-video img{width:100%;height:100%;object-fit:cover;display:block}
.blockcn-export-play{position:absolute;inset:50% auto auto 50%;width:68px;height:48px;margin:-24px 0 0 -34px;border-radius:12px;background:rgba(220,0,0,.9)}
.blockcn-export-play::after{content:"";position:absolute;left:28px;top:14px;border-style:solid;border-width:10px 0 10px 16px;border-color:transparent transparent transparent #fff}
.blockcn-export-page .toggle-chevron{cursor:pointer}
@media print{.blockcn-export-page .toggle[data-open="false"] [data-node-view-content-react]>*{display:revert !important}.blockcn-export-page .toggle-chevron{display:none}}
`;

  // Match selectors against the page as it will be written, so unused app CSS stays out of the file.
  const page = document.implementation.createHTMLDocument(options.title);
  if (themeClass) page.documentElement.className = themeClass;
  page.documentElement.setAttribute("dir", dir);
  const holder = page.createElement("div");
  holder.className = "blockcn-export-page";
  holder.appendChild(page.importNode(copy, true));
  page.body.appendChild(holder);

  await loadMathFonts(copy);
  const css = await collectPageCss(page);

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}" dir="${dir}" class="${escapeHtml(themeClass)}"${themeStyle ? ` style="${escapeHtml(themeStyle)}"` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(options.title)}</title>
<style>
${css}
${pageCss}
</style>
</head>
<body style="margin:0;background:${background}">
<div class="blockcn-export-page">
${copy.outerHTML}
</div>
<script>${TOGGLE_SCRIPT}</script>
</body>
</html>
`;
}
