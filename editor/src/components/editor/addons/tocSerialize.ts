import { collectOutline, readOutlineLevels } from "../../../editor-core/outline/collectOutline";
import { escapeHtml } from "../../../lib/export/html";
import { bindExportRegistry, type SerializerMap } from "../../../lib/export/registry";

export const tocSerializers: SerializerMap = {
  tocBlock: {
    html: (_node, ctx) => {
      const items = ctx.schema && ctx.root ? collectOutline(ctx.schema.nodeFromJSON(ctx.root), readOutlineLevels()) : [];
      const list = items
        .map((item) => `<li style="margin-left:${item.depth * 16}px">${escapeHtml(item.text)}</li>`)
        .join("");
      return `<nav style="margin:0 0 16px"><p style="font-weight:600;margin:0 0 8px">Contents</p><ul style="list-style:none;padding:0;margin:0">${list}</ul></nav>`;
    },
  },
};

export const tocExport = bindExportRegistry("toc", { serializers: tocSerializers });
