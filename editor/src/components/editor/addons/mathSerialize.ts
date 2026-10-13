import { CSS, attrString, escapeHtml, tag } from "../../../lib/export/html";
import { bindExportRegistry, type SerializerMap } from "../../../lib/export/registry";

export const mathSerializers: SerializerMap = {
  blockMath: {
    html: (node) => tag("pre", CSS.pre, escapeHtml(attrString(node, "latex") ?? "")),
  },
};

export const mathExport = bindExportRegistry("math", { serializers: mathSerializers });
