import { mergeAttributes, Node } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { withBlockBoundary } from "../../../components/editor/blockErrorBoundary";
import { markdownDestination, markdownLabel, safeUrl } from "../../../lib/mediaUrl";

function stringAttr(name: string) {
  return {
    default: "",
    parseHTML: (element: HTMLElement) => element.getAttribute(`data-${name}`) ?? "",
    renderHTML: (attributes: Record<string, string>) =>
      attributes[name] ? { [`data-${name}`]: attributes[name] } : {},
  };
}

export const LinkMention = Node.create({
  name: "linkMention",
  inline: true,
  group: "inline",
  atom: true,
  selectable: true,

  addAttributes() {
    return { url: stringAttr("url"), title: stringAttr("title"), favicon: stringAttr("favicon") };
  },

  parseHTML() {
    return [{ tag: "a[data-link-mention]" }];
  },

  renderHTML({ HTMLAttributes }) {
    const href = safeUrl(HTMLAttributes["data-url"]);
    return ["a", mergeAttributes({ "data-link-mention": "", href: href ?? undefined }, HTMLAttributes)];
  },

  renderMarkdown(node) {
    const title = String(node.attrs?.title || node.attrs?.url || "");
    const url = String(node.attrs?.url || "");
    return `[${markdownLabel(title)}](${markdownDestination(url)})`;
  },

  addNodeView() {
    return ReactNodeViewRenderer(LinkMentionView, { as: "span" });
  },
});

function LinkMentionView({ node }: ReactNodeViewProps) {
  const url = safeUrl(node.attrs.url);
  const favicon = safeUrl(node.attrs.favicon);
  const title = String(node.attrs.title || node.attrs.url || "");
  return (
    <NodeViewWrapper as="span" className="inline-flex items-center gap-1 align-baseline">
      {favicon ? <img src={favicon} alt="" className="size-4 rounded-sm" /> : null}
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-2">
          {title}
        </a>
      ) : (
        <span>{title}</span>
      )}
    </NodeViewWrapper>
  );
}

export const Bookmark = Node.create({
  name: "bookmark",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      url: stringAttr("url"),
      title: stringAttr("title"),
      description: stringAttr("description"),
      image: stringAttr("image"),
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="bookmark"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-type": "bookmark" }, HTMLAttributes)];
  },

  renderMarkdown(node) {
    const title = String(node.attrs?.title || node.attrs?.url || "");
    const url = String(node.attrs?.url || "");
    const description = String(node.attrs?.description || "");
    const link = `[${markdownLabel(title)}](${markdownDestination(url)})`;
    return description ? `${link}\n\n${description}` : link;
  },

  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(BookmarkView), { as: "div" });
  },
});

function BookmarkView({ node }: ReactNodeViewProps) {
  const url = safeUrl(node.attrs.url);
  const image = safeUrl(node.attrs.image);
  const title = String(node.attrs.title || node.attrs.url || "");
  const description = String(node.attrs.description || "");
  const body = (
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="font-medium">{title}</span>
      {description ? <span className="text-sm text-muted-foreground">{description}</span> : null}
    </span>
  );
  return (
    <NodeViewWrapper
      className="my-2 flex items-stretch gap-3 rounded-md border border-border p-3"
      data-bookmark=""
    >
      {image ? <img src={image} alt="" className="h-16 w-24 rounded-sm object-cover" /> : null}
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1">
          {body}
        </a>
      ) : (
        body
      )}
    </NodeViewWrapper>
  );
}
