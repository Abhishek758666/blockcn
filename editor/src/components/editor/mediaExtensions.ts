import { mediaExport } from "./mediaSerialize";
import Image from "@tiptap/extension-image";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { withBlockBoundary } from "../../components/editor/blockErrorBoundary";
import { ImageBlockView } from "./ImageBlockView";
import { VideoBlockView } from "./VideoBlockView";
import { AudioBlockView } from "./AudioBlockView";
import { FileBlockView } from "./FileBlockView";
import { LinkBlockView } from "./LinkBlockView";
import {
  AudioBlock,
  FileBlock,
  LinkBlock,
  VideoBlock,
} from "./mediaNodes";
import { blockcnStorage } from "../../editor-core/schema/blockcnNode";
import {
  MediaUpload,
  uploadAttributes,
  type MediaUploadOptions,
} from "./mediaUpload";
import { EmbedFrame } from "./embedFrame";
import { Gallery } from "./gallery";
import { GalleryView } from "./GalleryView";
import { markdownDestination, markdownLabel } from "../../lib/mediaUrl";

function numberAttr(name: string) {
  return {
    default: null as number | null,
    parseHTML: (element: HTMLElement) => {
      const value = Number(element.getAttribute(`data-${name}`));
      return Number.isFinite(value) ? value : null;
    },
    renderHTML: (attributes: Record<string, unknown>) => {
      const key = name === "crop-x" ? "cropX" : name === "crop-y" ? "cropY" : name === "crop-width" ? "cropWidth" : "cropHeight";
      const value = attributes[key];
      return typeof value === "number" ? { [`data-${name}`]: String(value) } : {};
    },
  };
}

const ImageBlock = Image.extend({
  addStorage() {
    return {
      ...this.parent?.(),
      ...blockcnStorage({ hideTextToolbar: true }),
    };
  },
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: "center",
        parseHTML: (element) =>
          element.getAttribute("data-align") ?? "center",
        renderHTML: (attributes) => ({
          "data-align": attributes.align,
        }),
      },
      background: {
        default: null,
        parseHTML: (element) =>
          element.getAttribute("data-background") || null,
        renderHTML: (attributes) =>
          attributes.background
            ? { "data-background": attributes.background }
            : {},
      },
      caption: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-caption") || null,
        renderHTML: (attributes) =>
          attributes.caption ? { "data-caption": attributes.caption } : {},
      },
      rotate: {
        default: 0,
        parseHTML: (element) => Number(element.getAttribute("data-rotate")) || 0,
        renderHTML: (attributes) => (attributes.rotate ? { "data-rotate": String(attributes.rotate) } : {}),
      },
      cropX: numberAttr("crop-x"),
      cropY: numberAttr("crop-y"),
      cropWidth: numberAttr("crop-width"),
      cropHeight: numberAttr("crop-height"),
      ...uploadAttributes,
    };
  },
  renderMarkdown(node) {
    const src = node.attrs?.src;
    if (typeof src !== "string" || !src) return "";
    const alt = typeof node.attrs?.alt === "string" ? markdownLabel(node.attrs.alt) : "";
    const dest = markdownDestination(src);
    const title = node.attrs?.title || node.attrs?.caption;
    if (typeof title === "string" && title) {
      return `![${alt}](${dest} "${title.replace(/(["\\])/g, "\\$1")}")`;
    }
    return `![${alt}](${dest})`;
  },
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(ImageBlockView));
  },
}).configure({
  inline: false,
});

const VideoBlockViewExt = VideoBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(VideoBlockView), { as: "div" });
  },
});

const AudioBlockViewExt = AudioBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(AudioBlockView), { as: "div" });
  },
});

const FileBlockViewExt = FileBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(FileBlockView), { as: "div" });
  },
});

const LinkBlockViewExt = LinkBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(withBlockBoundary(LinkBlockView), { as: "div" });
  },
});

export type MediaExtensionsOptions = MediaUploadOptions & {
  /** Hosts that `embedFrame` may show in an iframe. Empty means no iframe. */
  embedAllowlist?: string[];
};

/**
 * Image, video, audio, file, and link block nodes with their React NodeViews,
 * plus file upload, paste and drop. Pass `uploadFile` to store files on your
 * own backend; without it, files become tab-local object URLs (demo only),
 * except in a shared (collaborative) document, where uploads are refused with
 * an inline message and only URL embeds work.
 */
export function createMediaExtensions({ embedAllowlist = [], ...upload }: MediaExtensionsOptions = {}) {
  return [
    ImageBlock,
    Gallery.extend({
      addNodeView() {
        return ReactNodeViewRenderer(withBlockBoundary(GalleryView), { as: "div" });
      },
    }),
    VideoBlockViewExt,
    AudioBlockViewExt,
    FileBlockViewExt,
    LinkBlockViewExt,
    EmbedFrame.configure({ allowlist: embedAllowlist }),
    MediaUpload.configure(upload),
    mediaExport,
  ];
}

/** `createMediaExtensions()` with no `uploadFile`: uploads fall back to object URLs. */
export const mediaExtensions = createMediaExtensions();
