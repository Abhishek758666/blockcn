import { CSS, attrString, escapeHtml, tag } from "../../../lib/export/html";
import { bindExportRegistry, type SerializerMap } from "../../../lib/export/registry";
import { loadKatex } from "../../../lib/lazyKatex";

/** KaTeX markup, as the editor paints it. Loading KaTeX also adds its stylesheet to the page. */
async function paintMath(latex: string, displayMode: boolean): Promise<string> {
  const katex = await loadKatex();
  return katex.renderToString(latex, { displayMode, throwOnError: false });
}

export const mathSerializers: SerializerMap = {
  // The LaTeX source shows in the file; the wrapper's attributes let HTML import read it back as math.
  blockMath: {
    html: (node) => {
      const latex = escapeHtml(attrString(node, "latex") ?? "");
      return `<div data-type="block-math" data-latex="${latex}">${tag("pre", CSS.pre, latex)}</div>`;
    },
    paint: (node) => paintMath(attrString(node, "latex") ?? "", true),
  },
  inlineMath: {
    html: (node) => {
      const latex = escapeHtml(attrString(node, "latex") ?? "");
      return `<span data-type="inline-math" data-latex="${latex}"><code>${latex}</code></span>`;
    },
    paint: (node) => paintMath(attrString(node, "latex") ?? "", false),
  },
};

export const mathExport = bindExportRegistry("math", { serializers: mathSerializers });
