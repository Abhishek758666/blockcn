import { Extension, type Editor } from "@tiptap/core";
import { DOMParser as ProseMirrorDOMParser } from "@tiptap/pm/model";

/**
 * Formatting these clipboard shapes still drop. The structure the schema can
 * hold (headings, lists, tables, links, code, images) is kept.
 * These fixtures are reconstructed from each app's clipboard markup. This
 * environment cannot copy from the live apps.
 */
export const CLIPBOARD_FORMATTING_LOSSES = {
  "google-docs": "Text colour, font, and highlight are dropped. A heading is inferred from font size.",
  "word-desktop": "Comments, tracked changes, and theme colours are dropped. An embedded image (cid:) becomes an image placeholder with no src.",
  "word-web": "Text colour and fonts are dropped.",
  notion: "Databases and synced blocks are dropped. A toggle's text is kept, not a toggle block.",
  confluence: "Panels, macros, and status lozenges are dropped.",
  "github-markdown": "Syntax-highlight colours are dropped. The code text is kept.",
  "github-code": "Line numbers and token colours are dropped. The lines become one code block.",
  slack: "Emoji images become their alt text. Message chrome is dropped.",
  "apple-notes": "Sketches and attachments without an image source are dropped.",
  "web-page": "Page layout and classes are dropped. The table, headings, links, and image are kept.",
} as const;

const BLOCK_TAGS = /^(DIV|P|UL|OL|LI|TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|H[1-6]|PRE|BLOCKQUOTE|FIGURE|ARTICLE|SECTION|DETAILS)$/;

/** Rewrites known clipboard HTML into elements the schema already parses. */
export function normalizeClipboardHtml(html: string): string {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const root = parsed.body;
  unwrapDocsWrapper(root);
  removeOfficeParagraphs(root);
  convertGitHubCodeTables(root);
  convertWordLists(root);
  convertImageData(root);
  convertSlackEmoji(root);
  convertSlackSections(root);
  const headings = headingParagraphs(root);
  restyleSpans(root);
  for (const [paragraph, level] of headings) {
    if (!paragraph.isConnected) continue;
    const heading = parsed.createElement(`h${level}`);
    heading.innerHTML = paragraph.innerHTML;
    paragraph.replaceWith(heading);
  }
  promoteInlineDivs(root);
  return root.innerHTML;
}

/** Parses clipboard HTML the way a paste does and replaces the document. */
export function applyClipboardHtml(editor: Editor, html: string) {
  const transform = editor.view.someProp("transformPastedHTML");
  const next = typeof transform === "function" ? transform(html, editor.view) : html;
  const wrapper = document.createElement("div");
  wrapper.innerHTML = typeof next === "string" ? next : html;
  const node = ProseMirrorDOMParser.fromSchema(editor.schema).parse(wrapper);
  editor.commands.setContent(node.toJSON());
  editor.state.doc.check();
  return editor.getJSON();
}

export const ClipboardHtml = Extension.create({
  name: "clipboardHtml",
  transformPastedHTML(html: string) {
    return normalizeClipboardHtml(html);
  },
});

function unwrapDocsWrapper(root: ParentNode) {
  for (const wrapper of [...root.querySelectorAll("b[id^='docs-internal-guid']")]) {
    unwrap(wrapper);
  }
}

function removeOfficeParagraphs(root: ParentNode) {
  for (const element of [...root.querySelectorAll("*")]) {
    if (/^o:p$/i.test(element.tagName)) element.remove();
  }
}

function convertGitHubCodeTables(root: ParentNode) {
  for (const table of [...root.querySelectorAll("table")]) {
    const cells = [...table.querySelectorAll("td.blob-code, td.js-file-line")];
    if (!cells.length) continue;
    const pre = table.ownerDocument.createElement("pre");
    const code = table.ownerDocument.createElement("code");
    code.textContent = cells.map((cell) => cell.textContent ?? "").join("\n");
    pre.append(code);
    table.replaceWith(pre);
  }
}

function convertWordLists(root: ParentNode) {
  const paragraphs = [...root.querySelectorAll("p")];
  let index = 0;
  while (index < paragraphs.length) {
    const start = paragraphs[index];
    if (!start?.isConnected || wordListLevel(start) == null) {
      index += 1;
      continue;
    }
    const id = wordListId(start);
    const group: HTMLElement[] = [];
    let cursor = index;
    while (cursor < paragraphs.length) {
      const paragraph = paragraphs[cursor];
      if (!paragraph?.isConnected || wordListLevel(paragraph) == null || wordListId(paragraph) !== id) break;
      if (group.length && paragraph.previousElementSibling !== group[group.length - 1]) break;
      group.push(paragraph);
      cursor += 1;
    }
    const list = buildWordList(group);
    group[0]?.replaceWith(list);
    for (const extra of group.slice(1)) extra.remove();
    index = cursor;
  }
}

function buildWordList(group: HTMLElement[]): HTMLElement {
  const owner = group[0]!.ownerDocument;
  const items = group.map((paragraph) => wordListItem(paragraph));
  const root = owner.createElement(items[0]?.ordered ? "ol" : "ul");
  const stack: { list: HTMLElement; level: number }[] = [{ list: root, level: 1 }];
  for (const item of items) {
    while (stack.length > 1 && stack[stack.length - 1]!.level > item.level) stack.pop();
    while (stack[stack.length - 1]!.level < item.level) {
      const nested = owner.createElement(item.ordered ? "ol" : "ul");
      const parent = stack[stack.length - 1]!.list;
      let container = parent.lastElementChild;
      if (!container || container.tagName !== "LI") {
        container = owner.createElement("li");
        parent.append(container);
      }
      container.append(nested);
      stack.push({ list: nested, level: stack[stack.length - 1]!.level + 1 });
    }
    const li = owner.createElement("li");
    li.innerHTML = item.html;
    stack[stack.length - 1]!.list.append(li);
  }
  return root;
}

function wordListItem(paragraph: HTMLElement) {
  const level = wordListLevel(paragraph) ?? 1;
  let ordered = false;
  for (const span of [...paragraph.querySelectorAll("span")]) {
    if (!/mso-list:\s*Ignore/i.test(span.getAttribute("style") ?? "")) continue;
    ordered = ordered || /\d/.test(span.textContent ?? "");
    span.remove();
  }
  return { level, ordered, html: paragraph.innerHTML };
}

function wordListLevel(element: Element): number | null {
  const style = element.getAttribute("style") ?? "";
  const match = /mso-list:[^;"']*level(\d+)/i.exec(style);
  if (match) return Number(match[1]);
  if (/\bMsoListParagraph\b/.test(element.getAttribute("class") ?? "")) return 1;
  return null;
}

function wordListId(element: Element): string {
  return /mso-list:\s*(l\d+)/i.exec(element.getAttribute("style") ?? "")?.[1] ?? "";
}

function convertImageData(root: ParentNode) {
  for (const element of [...root.querySelectorAll("*")]) {
    if (!/imagedata/i.test(element.tagName)) continue;
    const src = element.getAttribute("src");
    if (!src) continue;
    const image = element.ownerDocument.createElement("img");
    image.setAttribute("src", src);
    image.setAttribute("alt", "");
    element.replaceWith(image);
  }
}

function convertSlackEmoji(root: ParentNode) {
  for (const image of [...root.querySelectorAll("img")]) {
    const className = image.getAttribute("class") ?? "";
    if (!/\b(emoji|c-emoji)\b/.test(className)) continue;
    image.replaceWith(image.ownerDocument.createTextNode(image.getAttribute("alt") ?? ""));
  }
}

function convertSlackSections(root: ParentNode) {
  for (const section of [...root.querySelectorAll(".p-rich_text_section")]) {
    if ([...section.children].some((child) => BLOCK_TAGS.test(child.tagName))) continue;
    const paragraph = section.ownerDocument.createElement("p");
    paragraph.innerHTML = section.innerHTML;
    section.replaceWith(paragraph);
  }
}

function headingParagraphs(root: ParentNode) {
  const found = new Map<HTMLElement, number>();
  for (const paragraph of root.querySelectorAll("p")) {
    if (paragraph.closest("li, td, th")) continue;
    const level = docsHeadingLevel(paragraph);
    if (level) found.set(paragraph, level);
  }
  return found;
}

function docsHeadingLevel(paragraph: Element): number | null {
  const sizes = fontSizes(paragraph);
  if (!sizes.length || Math.min(...sizes) < 13) return null;
  const size = Math.max(...sizes);
  if (size >= 18) return 1;
  if (size >= 15) return 2;
  return 3;
}

function fontSizes(element: Element): number[] {
  const sizes: number[] = [];
  const own = fontSizePt(element);
  if (own) sizes.push(own);
  for (const span of element.querySelectorAll("span")) {
    const size = fontSizePt(span);
    if (size) sizes.push(size);
  }
  return sizes;
}

function fontSizePt(element: Element): number | null {
  const style = element.getAttribute("style") ?? "";
  const points = /font-size:\s*([\d.]+)pt/i.exec(style);
  if (points) return Number(points[1]);
  const pixels = /font-size:\s*([\d.]+)px/i.exec(style);
  return pixels ? Number(pixels[1]) * 0.75 : null;
}

function restyleSpans(root: ParentNode) {
  for (const span of [...root.querySelectorAll("span")]) {
    const style = span.getAttribute("style") ?? "";
    const tags: string[] = [];
    if (/font-weight:\s*(bold|[6-9]00)/i.test(style)) tags.push("strong");
    if (/font-style:\s*italic/i.test(style)) tags.push("em");
    if (/text-decoration:[^;"]*underline/i.test(style)) tags.push("u");
    if (!tags.length) continue;
    const owner = span.ownerDocument;
    const outer = owner.createElement(tags[0]!);
    let current = outer;
    for (const tag of tags.slice(1)) {
      const next = owner.createElement(tag);
      current.append(next);
      current = next;
    }
    while (span.firstChild) current.append(span.firstChild);
    span.replaceWith(outer);
  }
}

function promoteInlineDivs(root: ParentNode) {
  for (const div of [...root.querySelectorAll("div")].reverse()) {
    if ([...div.children].some((child) => BLOCK_TAGS.test(child.tagName))) continue;
    if (!div.childNodes.length) continue;
    const paragraph = div.ownerDocument.createElement("p");
    paragraph.innerHTML = div.innerHTML;
    div.replaceWith(paragraph);
  }
}

function unwrap(element: Element) {
  const parent = element.parentNode;
  if (!parent) return;
  while (element.firstChild) parent.insertBefore(element.firstChild, element);
  element.remove();
}
