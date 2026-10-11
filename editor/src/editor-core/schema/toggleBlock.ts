import { Node, mergeAttributes } from "@tiptap/core";
import type { JSONContent } from "@tiptap/react";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    toggle: {
      insertToggle: () => ReturnType;
      setToggleOpen: (open: boolean) => ReturnType;
    };
  }
}

export const ToggleBlock = Node.create({
  name: "toggle",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      open: { default: true },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-toggle]",
        getAttrs: (element) => ({
          open: element instanceof HTMLElement ? element.getAttribute("data-open") !== "false" : true,
        }),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-toggle": "",
        "data-open": HTMLAttributes.open === false ? "false" : "true",
      }),
      0,
    ];
  },

  addCommands() {
    return {
      insertToggle:
        () =>
        ({ commands }) =>
          commands.insertContent(toggleContent()),
      setToggleOpen:
        (open) =>
        ({ commands }) =>
          commands.updateAttributes("toggle", { open }),
    };
  },

  renderMarkdown(node, helpers) {
    const open = node.attrs?.open !== false;
    const body = helpers.renderChildren(node.content ?? [], "\n\n");
    return `<details${open ? " open" : ""}>\n\n${body}\n\n</details>`;
  },
});

export function toggleContent(inner?: JSONContent, open = true): JSONContent {
  return {
    type: "toggle",
    attrs: { open },
    content: inner ? [inner] : [{ type: "paragraph" }],
  };
}
