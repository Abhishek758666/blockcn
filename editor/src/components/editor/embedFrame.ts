import { mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { withBlockBoundary } from "../../components/editor/blockErrorBoundary";
import { defineBlockcnNode } from "../../editor-core/schema/blockcnNode";
import { EmbedFrameView } from "./EmbedFrameView";

export interface EmbedFrameOptions {
  /** Hosts that may be shown in an iframe. Subdomains count. Empty embeds nothing. */
  allowlist: string[];
}

export const EmbedFrame = defineBlockcnNode<EmbedFrameOptions>({
  name: "embedFrame",
  blockcn: { hideTextToolbar: true },
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addOptions() {
    return { allowlist: [] };
  },
  addAttributes() {
    return {
      src: {
        default: null as string | null,
        parseHTML: (element) => element.getAttribute("data-src"),
        renderHTML: (attributes) => (attributes.src ? { "data-src": attributes.src } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="embedFrame"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-type": "embedFrame" }, HTMLAttributes)];
  },
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(EmbedFrameView), { as: "div" });
  },
});
