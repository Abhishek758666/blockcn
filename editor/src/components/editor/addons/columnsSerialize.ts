import type { JSONContent } from "@tiptap/core";
import { attrNumber } from "../../../lib/export/html";
import { bindExportRegistry, type ExportHtmlCtx, type SerializerMap } from "../../../lib/export/registry";

export const columnsSerializers: SerializerMap = {
  columns: {
    html: (node, ctx) =>
      `<div data-columns="" style="display:flex;gap:16px;margin:0 0 16px">${ctx.renderBlocks(node.content)}</div>`,
  },
  column: {
    html: (node: JSONContent, ctx: ExportHtmlCtx) => {
      const width = attrNumber(node, "width") ?? 50;
      return `<div data-column="" data-width="${width}" style="flex:1 1 ${width}%">${ctx.renderBlocks(node.content)}</div>`;
    },
  },
};

export const columnsExport = bindExportRegistry("columns", { serializers: columnsSerializers });
