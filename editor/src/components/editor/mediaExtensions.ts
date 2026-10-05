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

const ImageBlock = Image.extend({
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
    };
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

/** Image, video, audio, file, and link block nodes with their React NodeViews. */
export const mediaExtensions = [
  ImageBlock,
  VideoBlockViewExt,
  AudioBlockViewExt,
  FileBlockViewExt,
  LinkBlockViewExt,
];
