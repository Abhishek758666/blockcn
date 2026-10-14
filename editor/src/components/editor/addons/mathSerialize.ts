import { CSS, attrString, escapeHtml, tag } from "../../../lib/export/html";
import { bindExportRegistry, type SerializerMap } from "../../../lib/export/registry";

export const mathSerializers: SerializerMap = {
  blockMath: {
    html: (node) => tag("pre", CSS.pre, escapeHtml(attrString(node, "latex") ?? "")),
  },
  inlineMath: {
    html: (node) => `<code>${escapeHtml(attrString(node, "latex") ?? "")}</code>`,
  },
};

export const mathExport = bindExportRegistry("math", { serializers: mathSerializers });
