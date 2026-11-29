import { mergeAttributes } from "@tiptap/core";
import { defineBlockcnNode } from "../../../editor-core/schema/blockcnNode";
import { markdownDestination } from "../../../lib/mediaUrl";

const alignAttribute = {
  default: "center",
  parseHTML: (element: HTMLElement) =>
    element.getAttribute("data-align") ?? "center",
  renderHTML: (attributes: { align?: string }) => ({
    "data-align": attributes.align,
  }),
};

const backgroundAttribute = {
  default: null as string | null,
  parseHTML: (element: HTMLElement) =>
    element.getAttribute("data-background") || null,
  renderHTML: (attributes: { background?: string | null }) =>
    attributes.background ? { "data-background": attributes.background } : {},
};

/** Excalidraw whiteboard schema node. Scene JSON lives in `data-scene`. */
export const ExcalidrawBlockNode = defineBlockcnNode({
  name: "excalidrawBlock",
  blockcn: { hideTextToolbar: true },
  group: "block",
  /** Reorder via the side-menu grip; native drag on the node steals drawing. */
  draggable: false,
  selectable: true,

  addAttributes() {
    return {
      scene: {
        default: '{"elements":[],"appState":{},"files":{}}',
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-scene") ||
          '{"elements":[],"appState":{},"files":{}}',
        renderHTML: (attributes: { scene?: string }) =>
          attributes.scene && attributes.scene !== '{"elements":[],"appState":{},"files":{}}'
            ? { "data-scene": attributes.scene }
            : {},
      },
      align: alignAttribute,
      background: backgroundAttribute,
    };
  },

  parseHTML() {
    return [
      { tag: 'div[data-type="excalidrawBlock"]' },
      { tag: 'div[data-type="excalidraw"]' },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-type": "excalidrawBlock" }, HTMLAttributes),
    ];
  },

  renderMarkdown(node) {
    const src = node.attrs?.exportSrc;
    if (typeof src === "string" && src) return `![Drawing](${markdownDestination(src)})`;
    return "*[Drawing]*";
  },
});
