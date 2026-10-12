import Image from "@tiptap/extension-image";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ImageBlockView } from "@/components/editor/ImageBlockView";
import { VideoBlockView } from "@/components/editor/VideoBlockView";
import { AudioBlockView } from "@/components/editor/AudioBlockView";
import { FileBlockView } from "@/components/editor/FileBlockView";
import { LinkBlockView } from "@/components/editor/LinkBlockView";
import {
  AudioBlock,
  FileBlock,
  LinkBlock,
  VideoBlock,
} from "@/components/editor/mediaNodes";
import { blockcnStorage } from "@/editor-core/schema/blockcnNode";
import {
  MediaUpload,
  uploadAttributes,
  type MediaUploadOptions,
} from "@/components/editor/mediaUpload";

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
      ...uploadAttributes,
    };
  },
  renderMarkdown(node) {
    const src = node.attrs?.src;
    if (typeof src !== "string" || !src) return "";
    const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
    const title = node.attrs?.title || node.attrs?.caption;
    if (typeof title === "string" && title) {
      return `![${alt}](${src} "${title.replace(/(["\\])/g, "\\$1")}")`;
    }
    return `![${alt}](${src})`;
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageBlockView);
  },
}).configure({
  inline: false,
});

const VideoBlockViewExt = VideoBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(VideoBlockView, { as: "div" });
  },
});

const AudioBlockViewExt = AudioBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(AudioBlockView, { as: "div" });
  },
});

const FileBlockViewExt = FileBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(FileBlockView, { as: "div" });
  },
});

const LinkBlockViewExt = LinkBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(LinkBlockView, { as: "div" });
  },
});

export type MediaExtensionsOptions = MediaUploadOptions;

/**
 * Image, video, audio, file, and link block nodes with their React NodeViews,
 * plus file upload, paste and drop. Pass `uploadFile` to store files on your
 * own backend; without it, files become tab-local object URLs (demo only),
 * except in a shared (collaborative) document, where uploads are refused with
 * an inline message and only URL embeds work.
 */
export function createMediaExtensions(options: MediaExtensionsOptions = {}) {
  return [
    ImageBlock,
    VideoBlockViewExt,
    AudioBlockViewExt,
    FileBlockViewExt,
    LinkBlockViewExt,
    MediaUpload.configure(options),
  ];
}

/** `createMediaExtensions()` with no `uploadFile`: uploads fall back to object URLs. */
export const mediaExtensions = createMediaExtensions();
