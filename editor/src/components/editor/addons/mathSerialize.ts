import { CSS, attrString, escapeHtml, tag } from "../../../lib/export/html";
import { registerSerializer } from "../../../lib/export/registry";

registerSerializer("blockMath", {
  html: (node) => tag("pre", CSS.pre, escapeHtml(attrString(node, "latex") ?? "")),
});
