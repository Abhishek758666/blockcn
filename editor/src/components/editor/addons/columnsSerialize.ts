import type { JSONContent } from "@tiptap/core";
import { attrNumber } from "../../../lib/export/html";
import { registerSerializer, type ExportHtmlCtx } from "../../../lib/export/registry";

registerSerializer<ExportHtmlCtx>("columns", {
  html: (node, ctx) =>
    `<div style="display:flex;gap:16px;margin:0 0 16px">${ctx.renderBlocks(node.content)}</div>`,
});

registerSerializer<ExportHtmlCtx>("column", {
  html: (node: JSONContent, ctx) => {
    const width = attrNumber(node, "width") ?? 50;
    return `<div style="flex:1 1 ${width}%">${ctx.renderBlocks(node.content)}</div>`;
  },
});
