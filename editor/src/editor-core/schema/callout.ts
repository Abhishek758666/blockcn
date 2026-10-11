import { Node, mergeAttributes } from "@tiptap/core";
import type { JSONContent } from "@tiptap/react";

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
      color: { default: "yellow" },
    };
  },

  parseHTML() {
    return [{ tag: "aside[data-callout]" }];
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
    return body
      .split("\n")
      .map((line, index) => (index === 0 ? `> ${emoji} ${line}` : `> ${line}`))
      .join("\n");
  },
});

export function calloutContent(inner?: JSONContent): JSONContent {
  return {
    type: "callout",
    attrs: { emoji: "💡", color: "yellow" },
    content: inner ? [inner] : [{ type: "paragraph" }],
  };
}
