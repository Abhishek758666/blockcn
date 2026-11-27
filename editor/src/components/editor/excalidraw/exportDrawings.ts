import type { JSONContent } from "@tiptap/core";
import { CSS, escapeHtml, tag, withAlign } from "../../../lib/export/html";
import {
  bindExportRegistry,
  type DrawingCollector,
  type ExportHtmlCtx,
  type SerializerMap,
} from "../../../lib/export/registry";
import { safeUrl } from "../../../lib/mediaUrl";
import { parseScene } from "./hooks";

export const excalidrawSerializers: SerializerMap = {
  excalidrawBlock: {
    html: (node, ctx: ExportHtmlCtx) => {
      const src = safeUrl(ctx.takeDrawing());
      if (src) return `<img src="${escapeHtml(src)}" alt="Drawing" style="${withAlign(CSS.img, node)}">`;
      return tag("p", CSS.drawing, "Drawing");
    },
    // The visual export always uses the scene as a picture: a painted whiteboard is live
    // canvases plus Excalidraw's toolbars. An empty whiteboard is left out.
    paint: async (node) => {
      const src = await sceneToPngDataUrl(attrString(node, "scene"));
      if (!src) return "";
      return `<img src="${escapeHtml(src)}" alt="Drawing" style="${withAlign("max-width:100%;height:auto;display:block;margin:0 auto", node)}">`;
    },
  },
};

function attrString(node: JSONContent, key: string): string | null {
  const value = node.attrs?.[key];
  return typeof value === "string" && value ? value : null;
}

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function sceneToPngDataUrl(sceneJson: string | null): Promise<string | null> {
  if (!sceneJson) return null;
  const scene = parseScene(sceneJson);
  const elements = scene.elements.filter((element) => !("isDeleted" in element && element.isDeleted));
  if (!elements.length) return null;

  try {
    const { exportToBlob } = await import("@excalidraw/excalidraw");
    const blob = await exportToBlob({
      elements,
      appState: {
        exportBackground: true,
        exportWithDarkMode: false,
        viewBackgroundColor: scene.appState.viewBackgroundColor ?? "#ffffff",
      },
      files: scene.files ?? {},
      mimeType: "image/png",
      exportPadding: 16,
    });
    if (!blob) return null;
    return blobToDataUrl(blob);
  } catch {
    return null;
  }
}

export const collectExcalidrawDrawings: DrawingCollector = async (doc) => {
  const urls: string[] = [];
  const walk = async (node: JSONContent) => {
    if (node.type === "excalidrawBlock") {
      urls.push((await sceneToPngDataUrl(attrString(node, "scene"))) ?? "");
    }
    for (const child of node.content ?? []) await walk(child);
  };
  await walk(doc);
  return urls;
};

export const excalidrawExport = bindExportRegistry("excalidraw", {
  serializers: excalidrawSerializers,
  collectDrawings: collectExcalidrawDrawings,
});
