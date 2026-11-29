import { Node, mergeAttributes, type JSONContent } from "@tiptap/core";
import { admonitionLabel } from "./calloutAdmonition";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: {
      insertCallout: () => ReturnType;
    };
  }
}

export const CALLOUT_COLORS = ["gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red"] as const;

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      emoji: { default: "💡" },
      color: {
        default: "yellow",
        // Pasted or imported HTML can carry any string; keep the palette's names only.
        parseHTML: (element) => {
          const value = element.getAttribute("color");
          return value && (CALLOUT_COLORS as readonly string[]).includes(value) ? value : "yellow";
        },
      },
      type: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-type") || null,
        renderHTML: (attributes) => (attributes.type ? { "data-type": attributes.type } : {}),
      },
      icon: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-icon") || null,
        renderHTML: (attributes) => (attributes.icon ? { "data-icon": attributes.icon } : {}),
      },
    };
  },

  parseHTML() {
    // The HTML export puts the emoji beside a `[data-blockcn-content]` wrapper; only the wrapper is content.
    return [
      {
        tag: "aside[data-callout]",
        contentElement: (element) =>
          (element as HTMLElement).querySelector(":scope > [data-blockcn-content]") ?? (element as HTMLElement),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes(HTMLAttributes, { "data-callout": "", "data-color": HTMLAttributes.color }), 0];
  },

  addCommands() {
    return {
      insertCallout:
        () =>
        ({ commands }) =>
          commands.insertContent(calloutContent()),
    };
  },

  renderMarkdown(node, helpers) {
    const emoji = typeof node.attrs?.emoji === "string" ? node.attrs.emoji : "💡";
    const body = helpers.renderChildren(node.content ?? [], "\n\n");
    const label = admonitionLabel(node.attrs?.type);
    const lines = body.split("\n");
    if (label) return [`> [!${label}]`, ...lines.map((line) => `> ${line}`)].join("\n");
    return lines.map((line, index) => (index === 0 ? `> ${emoji} ${line}` : `> ${line}`)).join("\n");
  },
});

function calloutContent(inner?: JSONContent): JSONContent {
  return {
    type: "callout",
    attrs: { emoji: "💡", color: "yellow" },
    content: inner ? [inner] : [{ type: "paragraph" }],
  };
}
