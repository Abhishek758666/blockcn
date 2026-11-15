import { mergeAttributes, type JSONContent } from "@tiptap/core";
import { defineBlockcnNode } from "../../editor-core/schema/blockcnNode";
import { uploadAttributes } from "./mediaUpload";
import { formatFileSize } from "../../lib/mediaUpload";
import { markdownDestination, markdownLabel } from "../../lib/mediaUrl";

/** Markdown link for a media block. Empty when there is no src (upload placeholder). */
function markdownMediaLink(node: JSONContent, extra = ""): string {
  const src = node.attrs?.src;
  if (typeof src !== "string" || !src) return "";
  const name = node.attrs?.name;
  const label = typeof name === "string" && name ? name : src;
  return `[${markdownLabel(label)}](${markdownDestination(src)})${extra}`;
}

const mediaAttributes = {
  src: {
    default: null as string | null,
    parseHTML: (element: HTMLElement) =>
      element.getAttribute("data-src") || element.getAttribute("src") || null,
    renderHTML: (attributes: { src?: string | null }) =>
      attributes.src ? { "data-src": attributes.src } : {},
  },
  width: {
    default: null as number | null,
    parseHTML: (element: HTMLElement) => {
      const value =
        element.getAttribute("data-width") || element.getAttribute("width");
      return value ? Number(value) : null;
    },
    renderHTML: (attributes: { width?: number | null }) =>
      attributes.width ? { "data-width": attributes.width } : {},
  },
  align: {
    default: "center",
    parseHTML: (element: HTMLElement) =>
      element.getAttribute("data-align") ?? "center",
    renderHTML: (attributes: { align?: string }) => ({
      "data-align": attributes.align,
    }),
  },
  background: {
    default: null as string | null,
    parseHTML: (element: HTMLElement) =>
      element.getAttribute("data-background") || null,
    renderHTML: (attributes: { background?: string | null }) =>
      attributes.background ? { "data-background": attributes.background } : {},
  },
  ...uploadAttributes,
};

/** Block embeds. Names avoid native HTML `video` / `audio` tags. */
export const VideoBlock = defineBlockcnNode({
  name: "videoBlock",
  blockcn: { hideTextToolbar: true },
  group: "block",
  draggable: true,
  selectable: true,

  addAttributes() {
    return { ...mediaAttributes };
  },

  parseHTML() {
    return [
      { tag: 'div[data-type="videoBlock"]' },
      { tag: 'div[data-type="video"]' },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-type": "videoBlock" }, HTMLAttributes),
    ];
  },

  renderMarkdown(node) {
    return markdownMediaLink(node);
  },
});

export const AudioBlock = defineBlockcnNode({
  name: "audioBlock",
  blockcn: { hideTextToolbar: true },
  group: "block",
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: mediaAttributes.src,
      align: mediaAttributes.align,
      background: mediaAttributes.background,
      ...uploadAttributes,
    };
  },

  parseHTML() {
    return [
      { tag: 'div[data-type="audioBlock"]' },
      { tag: 'div[data-type="audio"]' },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-type": "audioBlock" }, HTMLAttributes),
    ];
  },

  renderMarkdown(node) {
    return markdownMediaLink(node);
  },
});

export const FileBlock = defineBlockcnNode({
  name: "fileBlock",
  blockcn: { hideTextToolbar: true },
  group: "block",
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: mediaAttributes.src,
      name: {
        default: null as string | null,
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-name") || null,
        renderHTML: (attributes: { name?: string | null }) =>
          attributes.name ? { "data-name": attributes.name } : {},
      },
      size: {
        default: null as number | null,
        parseHTML: (element: HTMLElement) => {
          const value = Number(element.getAttribute("data-size"));
          return Number.isFinite(value) && value > 0 ? value : null;
        },
        renderHTML: (attributes: { size?: number | null }) =>
          attributes.size ? { "data-size": attributes.size } : {},
      },
      mimeType: {
        default: null as string | null,
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-mime-type") || null,
        renderHTML: (attributes: { mimeType?: string | null }) =>
          attributes.mimeType ? { "data-mime-type": attributes.mimeType } : {},
      },
      align: mediaAttributes.align,
      background: mediaAttributes.background,
      ...uploadAttributes,
    };
  },

  parseHTML() {
    return [
      { tag: 'div[data-type="fileBlock"]' },
      { tag: 'div[data-type="file"]' },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-type": "fileBlock" }, HTMLAttributes),
    ];
  },

  renderMarkdown(node) {
    const size = node.attrs?.size;
    const extra = typeof size === "number" && size > 0 ? ` (${formatFileSize(size)})` : "";
    return markdownMediaLink(node, extra);
  },
});

export const LinkBlock = defineBlockcnNode({
  name: "linkBlock",
  blockcn: { hideTextToolbar: true },
  group: "block",
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: mediaAttributes.src,
      align: mediaAttributes.align,
      background: mediaAttributes.background,
    };
  },

  parseHTML() {
    return [
      { tag: 'div[data-type="linkBlock"]' },
      { tag: 'div[data-type="bookmark"]' },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-type": "linkBlock" }, HTMLAttributes),
    ];
  },

  renderMarkdown(node) {
    return markdownMediaLink(node);
  },
});
