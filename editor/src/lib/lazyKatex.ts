import type KatexModule from "katex";

type Katex = typeof KatexModule;
type RenderOptions = Parameters<Katex["render"]>[2];

let katex: Katex | null = null;
let loading: Promise<Katex> | null = null;

/** Loads KaTeX and its stylesheet once; later calls share the same promise. */
export function loadKatex(): Promise<Katex> {
  loading ??= Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(([module]) => {
    katex = module.default;
    return katex;
  });
  return loading;
}

/**
 * Stand-in used by the math node views. Until KaTeX has loaded, an expression
 * shows as its plain LaTeX, then it is rendered.
 */
const lazyKatex = {
  render(latex: string, element: HTMLElement, options?: RenderOptions) {
    if (katex) {
      katex.render(latex, element, options);
      return;
    }
    element.textContent = latex;
    element.setAttribute("data-katex-pending", latex);
    void loadKatex().then((loaded) => {
      // Skip if the node re-rendered with other LaTeX meanwhile.
      if (element.getAttribute("data-katex-pending") !== latex) return;
      element.removeAttribute("data-katex-pending");
      element.textContent = "";
      try {
        loaded.render(latex, element, options);
      } catch {
        element.textContent = latex;
      }
    });
  },
  renderToString(latex: string, options?: RenderOptions) {
    return katex ? katex.renderToString(latex, options) : latex;
  },
};

export default lazyKatex;
