import type { Editor, JSONContent } from "@tiptap/core";
import { DOMParser as ProseMirrorDOMParser } from "@tiptap/pm/model";
import { safeUrl } from "../../mediaUrl";

/**
 * Tags the schema already understands. Anything else becomes an unsupported
 * block. `div` is not on this list: mammoth uses it for text boxes and other
 * Word parts that have no block here.
 */
const KNOWN_TAGS = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "td",
  "th",
  "blockquote",
  "pre",
  "hr",
  "img",
  "a",
  "strong",
  "em",
  "b",
  "i",
  "u",
  "s",
  "code",
  "br",
  "span",
  "mark",
  "sub",
  "sup",
  "del",
  "ins",
]);

type ImportedImage = { src: string; alt: string };

/** Rewrites tags the schema does not parse into `div[data-unknown-block]`. */
export function markUnknownHtml(html: string): string {
  return prepareWordHtml(html).html;
}

/**
 * The image node does not parse `data:` URLs from HTML. Embedded pictures are
 * lifted out and put back as image nodes after the HTML is parsed.
 */
export function prepareWordHtml(html: string): { html: string; images: ImportedImage[] } {
  if (typeof DOMParser === "undefined") return { html, images: [] };
  const doc = new DOMParser().parseFromString(html, "text/html");
  const visit = (el: Element) => {
    for (const child of [...el.children]) visit(child);
    if (el === doc.body) return;
    if (KNOWN_TAGS.has(el.tagName.toLowerCase())) return;
    const replacement = doc.createElement("div");
    replacement.setAttribute("data-unknown-block", "");
    el.replaceWith(replacement);
  };
  visit(doc.body);
  unwrap(doc.body, ["tbody", "thead", "tfoot", "colgroup", "col"]);
  const images = takeDataImages(doc.body);
  liftImages(doc.body);
  // Reading innerHTML puts <tbody> back around rows. The table node wants <tr> directly under <table>.
  const htmlOut = doc.body.innerHTML.replace(/<\/?(?:tbody|thead|tfoot|colgroup|col)\b[^>]*>/gi, "");
  return { html: htmlOut, images };
}

function unwrap(body: HTMLElement, tags: string[]) {
  for (const tag of tags) {
    for (const el of [...body.querySelectorAll(tag)]) el.replaceWith(...el.childNodes);
  }
}

function takeDataImages(body: HTMLElement): ImportedImage[] {
  const images: ImportedImage[] = [];
  for (const img of [...body.querySelectorAll("img")]) {
    const src = img.getAttribute("src") ?? "";
    if (!src.startsWith("data:")) continue;
    // data:text/html and SVG are not images. Drop them before they can be re-uploaded.
    if (safeUrl(src) === null) {
      img.remove();
      continue;
    }
    const alt = img.getAttribute("alt") ?? "";
    const holder = body.ownerDocument.createElement("p");
    holder.textContent = `blockcn-import-image-${images.length}`;
    images.push({ src, alt });
    const block = img.closest("p, h1, h2, h3, h4, h5, h6");
    const onlyImage =
      block &&
      [...block.childNodes].every(
        (node) =>
          node === img ||
          ("contains" in node && node.contains(img)) ||
          (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()),
      );
    if (block && onlyImage) block.replaceWith(holder);
    else img.replaceWith(holder);
  }
  return images;
}

/** A block image cannot sit inside a paragraph. Mammoth puts `<img>` in a `<p>`. */
function liftImages(body: HTMLElement) {
  for (const img of [...body.querySelectorAll("img")]) {
    const block = img.closest("p, h1, h2, h3, h4, h5, h6");
    if (!block) continue;
    const onlyImage = [...block.childNodes].every(
      (node) =>
        node === img ||
        ("contains" in node && node.contains(img)) ||
        (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()),
    );
    if (onlyImage) block.replaceWith(img);
    else block.after(img);
  }
}

function restoreImages(node: JSONContent, images: ImportedImage[]) {
  if (!node.content) return;
  node.content = node.content.map((child) => {
    const token = child.content?.length === 1 ? child.content[0]?.text : undefined;
    const match = typeof token === "string" ? /^blockcn-import-image-(\d+)$/.exec(token) : null;
    const image = match ? images[Number(match[1])] : undefined;
    if (image?.src && safeUrl(image.src) && (child.type === "paragraph" || child.type === "heading")) {
      return { type: "image", attrs: { src: image.src, alt: image.alt || null } };
    }
    restoreImages(child, images);
    return child;
  });
}

/**
 * Parses HTML with the schema's DOM parser, the same path as paste, so a
 * `<tbody>` does not fail the strict HTML check. Does not change the document.
 */
/** Parses HTML in a document that is not the page, so markup cannot run there. */
function parseHtml(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

export function htmlToDocument(editor: Editor, html: string): JSONContent {
  const prepared = prepareWordHtml(html);
  const body = parseHtml(prepared.html).body;
  const json = ProseMirrorDOMParser.fromSchema(editor.schema).parse(body).toJSON() as JSONContent;
  restoreImages(json, prepared.images);
  return json;
}
