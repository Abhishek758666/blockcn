import { InputRule, mergeAttributes, Node } from "@tiptap/core";
import type { KatexOptions } from "katex";
import lazyKatex from "../../../lib/lazyKatex";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    blockMath: {
      insertBlockMath: (options: { latex: string; pos?: number }) => ReturnType;
    };
    inlineMath: {
      insertInlineMath: (options: { latex: string; pos?: number }) => ReturnType;
    };
  }
}

interface MathNodeOptions {
  katexOptions?: KatexOptions;
}

function renderInto(element: HTMLElement, latex: string, options: KatexOptions | undefined, errorClass: string) {
  try {
    lazyKatex.render(latex, element, options);
    element.classList.remove(errorClass);
  } catch {
    element.textContent = latex;
    element.classList.add(errorClass);
  }
}

/** Block math. KaTeX loads on the first render, from this file, with no bundler alias. */
export const BlockMath = Node.create<MathNodeOptions>({
  name: "blockMath",
  group: "block",
  atom: true,
  addOptions() {
    return { katexOptions: undefined };
  },
  addAttributes() {
    return {
      latex: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-latex"),
        renderHTML: (attributes) => ({ "data-latex": attributes.latex }),
      },
    };
  },
  addCommands() {
    return {
      insertBlockMath:
        (options) =>
        ({ commands, editor }) => {
          if (!options.latex) return false;
          return commands.insertContentAt(options.pos ?? editor.state.selection.from, {
            type: this.name,
            attrs: { latex: options.latex },
          });
        },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="block-math"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "block-math" })];
  },
  renderMarkdown(node) {
    const latex = typeof node.attrs?.latex === "string" ? node.attrs.latex : "";
    return ["$$", latex, "$$"].join("\n");
  },
  addInputRules() {
    return [
      new InputRule({
        find: /^\$\$\$([^$]+)\$\$\$$/,
        handler: ({ state, range, match }) => {
          const latex = match[1];
          if (!latex) return null;
          const $from = state.doc.resolve(range.from);
          const node = this.type.create({ latex });
          const whole =
            $from.parent.isTextblock && range.from === $from.start() && range.to === $from.end();
          const from = whole ? $from.before() : range.from;
          const to = whole ? $from.after() : range.to;
          state.tr.replaceWith(from, to, node);
        },
      }),
      new InputRule({
        find: /^\$\$ $/,
        handler: ({ state, range }) => {
          const $from = state.doc.resolve(range.from);
          const node = this.type.create({ latex: "" });
          const whole =
            $from.parent.isTextblock && range.from === $from.start() && range.to === $from.end();
          state.tr.replaceWith(whole ? $from.before() : range.from, whole ? $from.after() : range.to, node);
        },
      }),
    ];
  },
  addNodeView() {
    const { katexOptions } = this.options;
    return ({ node: initial }) => {
      let node = initial;
      const wrapper = document.createElement("div");
      const inner = document.createElement("div");
      wrapper.className = "tiptap-mathematics-render block-math-inner";
      wrapper.dataset.type = "block-math";
      wrapper.append(inner);
      const paint = () => {
        wrapper.setAttribute("data-latex", node.attrs.latex);
        renderInto(inner, node.attrs.latex, katexOptions, "block-math-error");
      };
      paint();
      return {
        dom: wrapper,
        update(updated) {
          if (updated.type.name !== node.type.name) return false;
          node = updated;
          paint();
          return true;
        },
      };
    };
  },
});

/** Inline math. Same lazy KaTeX load as {@link BlockMath}. */
export const InlineMath = Node.create<MathNodeOptions>({
  name: "inlineMath",
  group: "inline",
  inline: true,
  atom: true,
  addOptions() {
    return { katexOptions: undefined };
  },
  addAttributes() {
    return {
      latex: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-latex"),
        renderHTML: (attributes) => ({ "data-latex": attributes.latex }),
      },
    };
  },
  addCommands() {
    return {
      insertInlineMath:
        (options) =>
        ({ editor, tr }) => {
          if (!options.latex) return false;
          const from = options.pos ?? editor.state.selection.from;
          tr.replaceWith(from, from, this.type.create({ latex: options.latex }));
          return true;
        },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-type="inline-math"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { "data-type": "inline-math" })];
  },
  renderMarkdown(node) {
    const latex = typeof node.attrs?.latex === "string" ? node.attrs.latex : "";
    return `$${latex}$`;
  },
  addInputRules() {
    return [
      new InputRule({
        find: /(?<!\$)\$\$([^$\n]+?)\$\$(?!\$)/,
        handler: ({ state, range, match }) => {
          const latex = match[1];
          if (!latex) return null;
          state.tr.replaceWith(range.from, range.to, this.type.create({ latex }));
        },
      }),
      new InputRule({
        find: /(?<!\$)\$([^$\n]+?)\$(?!\$)$/,
        handler: ({ state, range, match }) => {
          const latex = match[1];
          if (!latex) return null;
          state.tr.replaceWith(range.from, range.to, this.type.create({ latex }));
        },
      }),
    ];
  },
  addNodeView() {
    const { katexOptions } = this.options;
    return ({ node: initial }) => {
      let node = initial;
      const wrapper = document.createElement("span");
      wrapper.className = "tiptap-mathematics-render";
      wrapper.dataset.type = "inline-math";
      const paint = () => {
        wrapper.setAttribute("data-latex", node.attrs.latex);
        renderInto(wrapper, node.attrs.latex, katexOptions, "inline-math-error");
      };
      paint();
      return {
        dom: wrapper,
        update(updated) {
          if (updated.type.name !== node.type.name) return false;
          node = updated;
          paint();
          return true;
        },
      };
    };
  },
});
