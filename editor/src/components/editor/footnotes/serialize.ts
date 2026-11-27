import type { JSONContent } from "@tiptap/core";
import { escapeHtml } from "../../../lib/export/html";
import type { ExportHtmlCtx, NodeSerializer, SerializerMap } from "../../../lib/export/registry";

function numbers(root: JSONContent | undefined): Map<string, number> {
  const map = new Map<string, number>();
  const walk = (node: JSONContent) => {
    if (node.type === "footnoteReference") {
      const id = String(node.attrs?.id ?? "");
      if (!map.has(id)) map.set(id, map.size + 1);
    }
    node.content?.forEach(walk);
  };
  if (root) walk(root);
  return map;
}

function numberOf(node: JSONContent, ctx: ExportHtmlCtx): number {
  const id = String(node.attrs?.id ?? "");
  return numbers(ctx.root).get(id) ?? 1;
}

const footnoteReference: NodeSerializer<ExportHtmlCtx> = {
  html(node, ctx) {
    const n = numberOf(node, ctx);
    const id = escapeHtml(String(node.attrs?.id ?? ""));
    // `data-footnote-ref` and `data-id` let HTML import read it back as a reference.
    return `<sup id="fnref-${n}" data-footnote-ref="" data-id="${id}"><a href="#fn-${n}">${n}</a></sup>`;
  },
};

const footnote: NodeSerializer<ExportHtmlCtx> = {
  html(node, ctx) {
    const n = numberOf(node, ctx);
    const body = ctx.renderBlocks(node.content);
    const id = escapeHtml(String(node.attrs?.id ?? ""));
    return `<aside class="blockcn-footnote" id="fn-${n}" data-type="footnote" data-id="${id}"><div data-blockcn-content="">${body}</div><a href="#fnref-${n}">${escapeHtml("Back")}</a></aside>`;
  },
};

export const footnoteSerializers: SerializerMap = { footnoteReference, footnote };

/** Stamps `n` on a copy so Markdown `[^n]` matches document order. The live document is unchanged. */
export function stampFootnoteNumbers(doc: JSONContent): JSONContent {
  const clone = structuredClone(doc);
  const map = new Map<string, number>();
  const walk = (node: JSONContent) => {
    if (node.type === "footnoteReference") {
      const id = String(node.attrs?.id ?? "");
      if (!map.has(id)) map.set(id, map.size + 1);
      node.attrs = { ...node.attrs, n: map.get(id) };
    }
    node.content?.forEach(walk);
  };
  walk(clone);
  const stamp = (node: JSONContent) => {
    if (node.type === "footnote") {
      const n = map.get(String(node.attrs?.id ?? ""));
      if (n) node.attrs = { ...node.attrs, n };
    }
    node.content?.forEach(stamp);
  };
  stamp(clone);
  return clone;
}
