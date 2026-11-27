import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { withBlockBoundary } from "../../../components/editor/blockErrorBoundary";
import { FootnoteReferenceView, FootnoteView } from "./views";

export const FootnoteReference = Node.create({
  name: "footnoteReference",
  inline: true,
  group: "inline",
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      id: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-id") ?? "",
        renderHTML: (attributes) => (attributes.id ? { "data-id": attributes.id } : {}),
      },
      n: { default: null as number | null, rendered: false },
    };
  },

  parseHTML() {
    return [{ tag: "sup[data-footnote-ref]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["sup", mergeAttributes({ "data-footnote-ref": "" }, HTMLAttributes)];
  },

  renderMarkdown(node) {
    return `[^${node.attrs?.n || 1}]`;
  },

  addNodeView() {
    return ReactNodeViewRenderer(FootnoteReferenceView, { as: "sup" });
  },
});

export const Footnote = Node.create({
  name: "footnote",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      id: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-id") ?? "",
        renderHTML: (attributes) => (attributes.id ? { "data-id": attributes.id } : {}),
      },
      n: { default: null as number | null, rendered: false },
    };
  },

  parseHTML() {
    // The HTML export wraps the note in `[data-blockcn-content]` next to a "Back" link, which is not content.
    return [
      {
        tag: 'aside[data-type="footnote"]',
        contentElement: (element) =>
          (element as HTMLElement).querySelector(":scope > [data-blockcn-content]") ?? (element as HTMLElement),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes({ "data-type": "footnote" }, HTMLAttributes), 0];
  },

  renderMarkdown(node, helpers) {
    const n = node.attrs?.n || 1;
    const body = helpers.renderChildren(node.content ?? [], " ").replace(/\s+/g, " ").trim();
    return `[^${n}]: ${body}`;
  },

  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(FootnoteView), { as: "aside" });
  },
});
