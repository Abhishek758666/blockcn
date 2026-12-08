import { type Editor, InputRule, mergeAttributes, Node } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { NodeSelection } from "@tiptap/pm/state";
import type { KatexOptions } from "katex";
import { getMessages } from "../../../editor-core/i18n/I18n";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";
import { observeLazyMount } from "../../../editor-core/view/lazyMount";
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

/** Paints KaTeX once the node is on screen. The formula stays in `data-latex` either way. */
function mountMath(element: HTMLElement, paint: () => void, clear: () => void, reserve: () => void) {
  const show = (mounted: boolean) => {
    element.dataset.lazyMount = mounted ? "ready" : "placeholder";
    if (mounted) {
      element.style.minHeight = "";
      element.style.minWidth = "";
      element.style.display = "";
      paint();
      return;
    }
    clear();
    reserve();
  };
  show(false);
  return observeLazyMount(element, show);
}

/** Dispatched on a math node's DOM to open its LaTeX field. */
export const MATH_EDIT_EVENT = "blockcn-math-edit";

/** Opens the LaTeX field of the math node at `pos`. Returns whether there was one. */
export function openMathEditor(editor: Editor, pos: number): boolean {
  const node = editor.state.doc.nodeAt(pos);
  if (!node || (node.type.name !== "blockMath" && node.type.name !== "inlineMath")) return false;
  const dom = editor.view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement)) return false;
  dom.dispatchEvent(new CustomEvent(MATH_EDIT_EVENT));
  return true;
}

/** The first math node of `typeName` within a few positions of `pos`, for a just-inserted node. */
export function findMathNear(editor: Editor, pos: number, typeName: string): number | null {
  const { doc } = editor.state;
  let found: number | null = null;
  doc.nodesBetween(Math.max(0, pos - 2), Math.min(doc.content.size, pos + 3), (node, at) => {
    if (found == null && node.type.name === typeName) found = at;
    return found == null;
  });
  return found;
}

interface MathFieldOptions {
  editor: Editor;
  getPos: () => number | undefined;
  getNode: () => PMNode;
  wrapper: HTMLElement;
  inline: boolean;
  /** Renders `latex` in place, so the formula previews while it is typed. */
  preview: (latex: string) => void;
}

/**
 * The LaTeX field of a math node view. Clicking the formula, or Enter while
 * it is selected, opens it under the formula with a live preview. Enter (or
 * leaving the field) saves; Esc restores the formula. Saving an empty field
 * removes the node.
 */
function attachMathField({ editor, getPos, getNode, wrapper, inline, preview }: MathFieldOptions) {
  let panel: HTMLElement | null = null;
  let field: HTMLInputElement | HTMLTextAreaElement | null = null;

  const canEdit = () => editor.isEditable && !isEditorLocked(editor.state);

  const reselect = () => {
    const pos = getPos();
    if (pos == null || !editor.state.doc.nodeAt(pos)) return;
    editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, pos)));
    editor.view.focus();
  };

  const close = (save: boolean) => {
    if (!panel || !field) return;
    const value = field.value.trim();
    // Clear first: removing the focused field fires its blur, which calls close again.
    const current = panel;
    panel = null;
    field = null;
    current.remove();
    wrapper.classList.remove("math-editing");
    const pos = getPos();
    const node = getNode();
    if (!save || pos == null) {
      preview(node.attrs.latex);
      reselect();
      return;
    }
    if (!value) {
      editor.view.dispatch(editor.state.tr.delete(pos, pos + node.nodeSize));
      editor.view.focus();
      return;
    }
    if (value !== node.attrs.latex) {
      editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, latex: value }));
    } else {
      preview(value);
    }
    reselect();
  };

  const open = () => {
    if (panel || !canEdit()) return;
    const messages = getMessages(editor).math;
    panel = document.createElement(inline ? "span" : "div");
    panel.className = inline ? "math-field math-field-inline" : "math-field";
    panel.contentEditable = "false";
    const input: HTMLInputElement | HTMLTextAreaElement = inline
      ? document.createElement("input")
      : document.createElement("textarea");
    input.className = "math-field-input";
    input.setAttribute("aria-label", messages.field);
    input.spellcheck = false;
    input.value = getNode().attrs.latex;
    if (input instanceof HTMLTextAreaElement) input.rows = Math.min(8, Math.max(2, input.value.split("\n").length));
    const hint = document.createElement("span");
    hint.className = "math-field-hint";
    hint.textContent = inline ? messages.hint : messages.blockHint;
    panel.append(input, hint);
    field = input;
    input.addEventListener("input", () => preview(input.value));
    (input as HTMLElement).addEventListener("keydown", (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(false);
      } else if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        close(true);
      }
      event.stopPropagation();
    });
    input.addEventListener("blur", () => close(true));
    wrapper.classList.add("math-editing");
    wrapper.append(panel);
    input.focus();
    input.select();
  };

  const onClick = (event: MouseEvent) => {
    if (panel && event.target instanceof globalThis.Node && panel.contains(event.target)) return;
    open();
  };
  wrapper.addEventListener("click", onClick);
  wrapper.addEventListener(MATH_EDIT_EVENT, open);

  return {
    contains: (target: EventTarget | null) =>
      Boolean(panel && target instanceof globalThis.Node && panel.contains(target)),
    isOpen: () => panel != null,
    destroy() {
      wrapper.removeEventListener("click", onClick);
      wrapper.removeEventListener(MATH_EDIT_EVENT, open);
    },
  };
}

/** Enter on a selected math node opens its LaTeX field. */
function editSelectedMath(editor: Editor, typeName: string): boolean {
  const { selection } = editor.state;
  if (!(selection instanceof NodeSelection) || selection.node.type.name !== typeName) return false;
  return openMathEditor(editor, selection.from);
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
        ({ commands, tr }) => {
          if (!options.latex) return false;
          // tr, not editor.state: in a chain after deleteRange the editor state is stale.
          return commands.insertContentAt(options.pos ?? tr.selection.from, {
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
  // `$$ … $$` on its own lines, as written above, so Markdown import reads it back as math.
  markdownTokenizer: {
    name: "blockMath",
    level: "block",
    start: (src: string) => src.indexOf("$$"),
    tokenize(src: string) {
      const match = /^\$\$[ \t]*\n([\s\S]*?)\n[ \t]*\$\$[ \t]*(?:\n|$)/.exec(src);
      if (!match) return undefined;
      return { type: "blockMath", raw: match[0], text: match[1]!.trim() };
    },
  },
  parseMarkdown(token) {
    return { type: "blockMath", attrs: { latex: typeof token.text === "string" ? token.text : "" } };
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
          const at = whole ? $from.before() : range.from;
          state.tr.replaceWith(at, whole ? $from.after() : range.to, node);
          // Open the empty block's LaTeX field, as the slash item does. Left node-selected, the
          // block was replaced by the first character typed. Wait a frame for its view to exist.
          const editor = this.editor;
          requestAnimationFrame(() => {
            if (editor.isDestroyed) return;
            const pos = findMathNear(editor, at, this.name);
            if (pos != null) openMathEditor(editor, pos);
          });
        },
      }),
    ];
  },
  addKeyboardShortcuts() {
    return { Enter: () => editSelectedMath(this.editor, this.name) };
  },
  addNodeView() {
    const { katexOptions } = this.options;
    return ({ node: initial, editor, getPos }) => {
      let node = initial;
      const wrapper = document.createElement("div");
      const inner = document.createElement("div");
      wrapper.className = "tiptap-mathematics-render block-math-inner";
      wrapper.dataset.type = "block-math";
      wrapper.style.minHeight = "2.5rem";
      wrapper.append(inner);
      const paint = () => {
        wrapper.setAttribute("data-latex", node.attrs.latex);
        renderInto(inner, node.attrs.latex, katexOptions, "block-math-error");
      };
      wrapper.setAttribute("data-latex", node.attrs.latex);
      const stop = mountMath(wrapper, paint, () => {
        inner.replaceChildren();
      }, () => {
        wrapper.style.minHeight = "2.5rem";
      });
      const mathField = attachMathField({
        editor,
        getPos,
        getNode: () => node,
        wrapper,
        inline: false,
        preview: (latex) => renderInto(inner, latex, katexOptions, "block-math-error"),
      });
      return {
        dom: wrapper,
        update(updated) {
          if (updated.type.name !== node.type.name) return false;
          node = updated;
          wrapper.setAttribute("data-latex", node.attrs.latex);
          if (wrapper.dataset.lazyMount === "ready" && !mathField.isOpen()) paint();
          return true;
        },
        stopEvent: (event) => mathField.contains(event.target),
        ignoreMutation: (mutation) => mutation.type !== "selection" || mathField.contains(mutation.target),
        destroy() {
          stop();
          mathField.destroy();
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
        ({ tr }) => {
          if (!options.latex) return false;
          const from = options.pos ?? tr.selection.from;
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
  // `$…$`. Not `$ ` (a price before a space) and not `$` before a digit, so "$5 and $10" stays text.
  markdownTokenizer: {
    name: "inlineMath",
    level: "inline",
    start: (src: string) => src.indexOf("$"),
    tokenize(src: string) {
      const match = /^\$(?![\s$])([^$\n]+?)(?<!\s)\$(?![\d$])/.exec(src);
      if (!match) return undefined;
      return { type: "inlineMath", raw: match[0], text: match[1]! };
    },
  },
  parseMarkdown(token) {
    return { type: "inlineMath", attrs: { latex: typeof token.text === "string" ? token.text : "" } };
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
  addKeyboardShortcuts() {
    return { Enter: () => editSelectedMath(this.editor, this.name) };
  },
  addNodeView() {
    const { katexOptions } = this.options;
    return ({ node: initial, editor, getPos }) => {
      let node = initial;
      const wrapper = document.createElement("span");
      // The rendered formula goes in its own span, so the LaTeX field beside it survives a repaint.
      const inner = document.createElement("span");
      wrapper.append(inner);
      wrapper.className = "tiptap-mathematics-render";
      wrapper.dataset.type = "inline-math";
      wrapper.style.display = "inline-block";
      wrapper.style.minWidth = "1.5rem";
      wrapper.style.minHeight = "1.25rem";
      const paint = () => {
        wrapper.setAttribute("data-latex", node.attrs.latex);
        renderInto(inner, node.attrs.latex, katexOptions, "inline-math-error");
      };
      wrapper.setAttribute("data-latex", node.attrs.latex);
      const stop = mountMath(wrapper, paint, () => {
        inner.textContent = "";
      }, () => {
        wrapper.style.display = "inline-block";
        wrapper.style.minWidth = "1.5rem";
        wrapper.style.minHeight = "1.25rem";
      });
      const mathField = attachMathField({
        editor,
        getPos,
        getNode: () => node,
        wrapper,
        inline: true,
        preview: (latex) => renderInto(inner, latex, katexOptions, "inline-math-error"),
      });
      return {
        dom: wrapper,
        update(updated) {
          if (updated.type.name !== node.type.name) return false;
          node = updated;
          wrapper.setAttribute("data-latex", node.attrs.latex);
          if (wrapper.dataset.lazyMount === "ready" && !mathField.isOpen()) paint();
          return true;
        },
        stopEvent: (event) => mathField.contains(event.target),
        ignoreMutation: (mutation) => mutation.type !== "selection" || mathField.contains(mutation.target),
        destroy() {
          stop();
          mathField.destroy();
        },
      };
    };
  },
});
