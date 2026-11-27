import { PRINT_DOCUMENT_CSS } from "./docx/printDocument";
import { escapeHtml } from "./html";

const EDITING_CHROME = [
  ".column-resize",
  ".columns-toolbar",
  ".table-grip",
  ".table-add",
  ".column-resize-handle",
  ".table-rail",
  ".ProseMirror-gapcursor",
  ".collaboration-cursor__caret",
  ".ProseMirror-yjs-cursor",
  "button.cursor-ew-resize",
].join(",");

export interface EditorSnapshotOptions {
  title: string;
  dir?: "ltr" | "rtl";
  lang?: string;
}

/** CSS the page actually applied, so the exported file uses the editor's styles. */
function collectPageCss(): string {
  const chunks: string[] = [];
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of rules) {
      try {
        chunks.push(rule.cssText);
      } catch {
        // A single unreadable rule should not drop the rest of the sheet.
      }
    }
  }
  return chunks.join("\n").replace(/<\/style/gi, "<\\/style");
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
async function inlineLocalImages(root: HTMLElement) {
  const origin = location.origin;
  const images = [...root.querySelectorAll("img")];
  await Promise.all(
    images.map(async (image) => {
      const src = image.getAttribute("src");
      if (!src || src.startsWith("data:")) return;
      let absolute = src;
      try {
        absolute = new URL(src, location.href).href;
      } catch {
        return;
      }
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

function stripEditingChrome(root: HTMLElement) {
  root.querySelectorAll(EDITING_CHROME).forEach((node) => node.remove());
  root.querySelectorAll("script").forEach((node) => node.remove());
  root.querySelectorAll<HTMLElement>("[contenteditable]").forEach((node) => node.removeAttribute("contenteditable"));
  root.classList.remove("ProseMirror-focused");
  root.querySelectorAll(".ProseMirror-selectednode, .is-selected").forEach((node) => {
    node.classList.remove("ProseMirror-selectednode", "is-selected", "ring-2", "ring-ring", "ring-offset-2");
  });
  for (const element of [root, ...root.querySelectorAll<HTMLElement>("*")]) {
    for (const attr of [...element.attributes]) {
      if (attr.name.startsWith("on")) element.removeAttribute(attr.name);
    }
  }
}

/**
 * A standalone HTML document of the editor as it is painted: the live DOM,
 * the page's styles, and the current theme. HTML download and PDF print both
 * use this so the file matches the editor instead of a separate stylesheet.
 */
export async function snapshotEditorDocument(root: HTMLElement, options: EditorSnapshotOptions): Promise<string> {
  const copy = root.cloneNode(true) as HTMLElement;
  replaceCanvases(root, copy);
  stripEditingChrome(copy);
  await inlineLocalImages(copy);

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
.blockcn-export-page :is(.column-resize,.columns-toolbar,.table-grip,.table-add,.column-resize-handle,.table-rail,.ProseMirror-gapcursor,.collaboration-cursor__caret,.ProseMirror-yjs-cursor){display:none !important}
.blockcn-export-page .ProseMirror-selectednode::before{display:none !important}
`;

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}" dir="${dir}" class="${escapeHtml(themeClass)}"${themeStyle ? ` style="${escapeHtml(themeStyle)}"` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(options.title)}</title>
<style>
${collectPageCss()}
${pageCss}
</style>
</head>
<body style="margin:0;background:${background}">
<div class="blockcn-export-page">
${copy.outerHTML}
</div>
</body>
</html>
`;
}
