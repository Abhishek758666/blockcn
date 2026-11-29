import { mergeAttributes, Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { withBlockBoundary } from "../../../components/editor/blockErrorBoundary";
import { PageLinkView, PageMentionView } from "./views";

function cachedAttrs() {
  return {
    id: {
      default: "",
      parseHTML: (element: HTMLElement) => element.getAttribute("data-page-id") ?? "",
      renderHTML: (attributes: Record<string, string>) =>
        attributes.id ? { "data-page-id": attributes.id } : {},
    },
    title: {
      default: "",
      parseHTML: (element: HTMLElement) => element.getAttribute("data-page-title") ?? element.textContent ?? "",
      renderHTML: (attributes: Record<string, string>) =>
        attributes.title ? { "data-page-title": attributes.title } : {},
    },
    icon: {
      default: "",
      parseHTML: (element: HTMLElement) => element.getAttribute("data-page-icon") ?? "",
      renderHTML: (attributes: Record<string, string>) =>
        attributes.icon ? { "data-page-icon": attributes.icon } : {},
    },
    missing: {
      default: false,
      parseHTML: (element: HTMLElement) => element.hasAttribute("data-missing"),
      renderHTML: (attributes: Record<string, unknown>) => (attributes.missing ? { "data-missing": "" } : {}),
    },
  };
}

function pageMarkdown(node: { attrs?: Record<string, unknown> }) {
  const title = String(node.attrs?.title || "page");
  return `[[${title}]]`;
}

export const PageMention = Node.create({
  name: "pageMention",
  inline: true,
  group: "inline",
  atom: true,
  selectable: true,

  addAttributes: cachedAttrs,

  parseHTML() {
    return [{ tag: "span[data-page-mention]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes({ "data-page-mention": "" }, HTMLAttributes)];
  },

  renderMarkdown: pageMarkdown,

  addNodeView() {
    return ReactNodeViewRenderer(PageMentionView, { as: "span" });
  },
});

export const PageLink = Node.create({
  name: "pageLink",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes: cachedAttrs,

  parseHTML() {
    return [{ tag: "div[data-page-link]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-page-link": "" }, HTMLAttributes)];
  },

  renderMarkdown: pageMarkdown,

  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(PageLinkView), { as: "div" });
  },
});
