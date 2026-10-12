import type KatexModule from "katex";

type Katex = typeof KatexModule;
type RenderOptions = Parameters<Katex["render"]>[2];

let katex: Katex | null = null;
let loading: Promise<Katex> | null = null;

/** Loads KaTeX once; later calls share the same promise. (Its stylesheet is imported by addons/math.ts.) */
export function loadKatex(): Promise<Katex> {
  loading ??= import("katex").then((module) => {
    katex = module.default;
    return katex;
  });
  return loading;
}

/**
 * Stand-in for `katex` in the math node views (see vite.config.ts): until
 * KaTeX has loaded, an expression shows as its plain LaTeX, then it is
 * rendered. Only `render` is used by @tiptap/extension-mathematics.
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
