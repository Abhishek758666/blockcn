import { findChildren } from "@tiptap/core";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { withBlockBoundary } from "../../../editor-core/view/blockError";
import { CalloutView } from "./CalloutView";
import { CodeBlockView } from "./CodeBlockView";
import { ToggleView } from "./ToggleView";
import { lowlight } from "./codeLanguages";
import { blockcnStorage } from "../../../editor-core/schema/blockcnNode";
import { Callout } from "../../../editor-core/schema/callout";
import { ToggleBlock } from "../../../editor-core/schema/toggleBlock";


declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    codeBlockLanguage: {
      setCodeBlockLanguage: (language: string | null) => ReturnType;
    };
  }
}

type HastNode = { value?: string; properties?: { className?: string[] }; children?: HastNode[] };

function parseHighlightNodes(nodes: HastNode[], className: string[] = []): { text: string; classes: string[] }[] {
  return nodes.flatMap((node) => {
    const classes = [...className, ...(node.properties?.className ?? [])];
    if (node.children) return parseHighlightNodes(node.children, classes);
    return [{ text: node.value ?? "", classes }];
  });
}

function highlightDecorations(
  doc: Transaction["doc"],
  name: string,
  lowlight: {
    highlight: (language: string, value: string) => { children?: HastNode[] };
    highlightAuto: (value: string) => { children?: HastNode[] };
    listLanguages: () => string[];
    registered?: (language: string) => boolean;
  },
  defaultLanguage: string | null,
): DecorationSet {
  const decorations: Decoration[] = [];
  for (const block of findChildren(doc, (node) => node.type.name === name)) {
    let from = block.pos + 1;
    const language = (block.node.attrs.language as string | null) || defaultLanguage;
    const known =
      Boolean(language) &&
      (lowlight.listLanguages().includes(language!) || lowlight.registered?.(language!) === true);
    const result = known ? lowlight.highlight(language!, block.node.textContent) : lowlight.highlightAuto(block.node.textContent);
    for (const node of parseHighlightNodes(result.children ?? [])) {
      const to = from + node.text.length;
      if (node.classes.length) decorations.push(Decoration.inline(from, to, { class: node.classes.join(" ") }));
      from = to;
    }
  }
  return DecorationSet.create(doc, decorations);
}

function transactionTouchesCode(tr: Transaction, name: string): boolean {
  if (tr.selection.$head.parent.type.name === name) return true;
  for (const step of tr.steps) {
    const replace = step as { from?: number; to?: number; pos?: number; slice?: { content: Transaction["doc"]["content"] } };
    if (typeof replace.pos === "number") {
      const node = tr.doc.nodeAt(replace.pos);
      if (node?.type.name === name) return true;
    }
    if (replace.slice) {
      let hit = false;
      replace.slice.content.descendants((node) => {
        if (node.type.name === name) {
          hit = true;
          return false;
        }
        return true;
      });
      if (hit) return true;
    }
    if (typeof replace.from === "number" && typeof replace.to === "number" && replace.from < replace.to) {
      // A later step in the same transaction uses positions in the doc so far,
      // which can sit past `tr.before`. Clamping keeps the highlight scan from
      // throwing and aborting undo.
      const size = tr.before.content.size;
      const from = Math.max(0, Math.min(replace.from, size));
      const to = Math.max(from, Math.min(replace.to, size));
      if (from >= to) continue;
      let hit = false;
      tr.before.nodesBetween(from, to, (node) => {
        if (node.type.name === name) {
          hit = true;
          return false;
        }
        return !hit;
      });
      if (hit) return true;
    }
  }
  return false;
}

const codeHighlightKey = new PluginKey("blockcnCodeHighlight");

export const codeBlockExtension = CodeBlockLowlight.extend({
  addProseMirrorPlugins() {
    const name = this.name;
    const lowlight = this.options.lowlight;
    const defaultLanguage = this.options.defaultLanguage;
    const parent = (this.parent?.() ?? []).filter(
      (plugin) => !String((plugin as { key?: unknown }).key).startsWith("lowlight"),
    );
    const language = defaultLanguage ?? null;
    return [
      ...parent,
      new Plugin({
        key: codeHighlightKey,
        state: {
          init: (_, { doc }) => highlightDecorations(doc, name, lowlight, language),
          apply(tr, decorations) {
            if (!tr.docChanged || !transactionTouchesCode(tr, name)) return decorations.map(tr.mapping, tr.doc);
            return highlightDecorations(tr.doc, name, lowlight, language);
          },
        },
        props: {
          decorations(state) {
            return codeHighlightKey.getState(state);
          },
        },
      }),
      new Plugin({
        key: new PluginKey("codeExit"),
        props: {
          handleKeyDown: (_view, event) => {
            if (event.key !== "Escape" && event.key !== "Tab") this.storage.exitOnTab = false;
            return false;
          },
        },
      }),
    ];
  },

  addAttributes() {
    return {
      ...this.parent?.(),
      filename: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-filename"),
        renderHTML: (attributes: { filename?: string | null }) =>
          attributes.filename ? { "data-filename": attributes.filename } : {},
      },
      highlightLines: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-highlight"),
        renderHTML: (attributes: { highlightLines?: string | null }) =>
          attributes.highlightLines ? { "data-highlight": attributes.highlightLines } : {},
      },
      lineNumbers: {
        default: false,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-line-numbers") === "true",
        renderHTML: (attributes: { lineNumbers?: boolean }) =>
          attributes.lineNumbers ? { "data-line-numbers": "true" } : {},
      },
      wordWrap: {
        default: false,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-word-wrap") === "true",
        renderHTML: (attributes: { wordWrap?: boolean }) =>
          attributes.wordWrap ? { "data-word-wrap": "true" } : {},
      },
    };
  },

  addStorage() {
    return {
      ...this.parent?.(),
      ...blockcnStorage({ hideTextToolbar: true }),
      exitOnTab: false,
    };
  },

  addCommands() {
    return {
      ...this.parent?.(),
      setCodeBlockLanguage:
        (language) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { language }),
    };
  },

  addKeyboardShortcuts() {
    const parent = this.parent?.() ?? {};
    return {
      ...parent,
      Escape: () => {
        if (!this.editor.isActive(this.name)) return false;
        this.storage.exitOnTab = true;
        return true;
      },
      Tab: () => {
        if (!this.editor.isActive(this.name)) return false;
        if (this.storage.exitOnTab) {
          this.storage.exitOnTab = false;
          return false;
        }
        return parent.Tab?.({ editor: this.editor }) ?? false;
      },
      "Shift-Tab": () => {
        if (!this.editor.isActive(this.name)) return false;
        if (this.storage.exitOnTab) {
          this.storage.exitOnTab = false;
          return false;
        }
        return parent["Shift-Tab"]?.({ editor: this.editor }) ?? false;
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(CodeBlockView), { selectedOnTextSelection: true });
  },
}).configure({ lowlight, enableTabIndentation: true, tabSize: 2 });

export const calloutExtension = Callout.extend({
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(CalloutView), { selectedOnTextSelection: true });
  },
});

export const toggleExtension = ToggleBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(ToggleView));
  },
});
