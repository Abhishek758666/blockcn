import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Placeholder from "@tiptap/extension-placeholder";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { NodeRange } from "@tiptap/extension-node-range";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ImageBlockView } from "@/components/editor/ImageBlockView";
import { VideoBlockView } from "@/components/editor/VideoBlockView";
import { AudioBlockView } from "@/components/editor/AudioBlockView";
import { FileBlockView } from "@/components/editor/FileBlockView";
import { LinkBlockView } from "@/components/editor/LinkBlockView";
import { SketchBlockView } from "@/components/editor/SketchBlockView";
import {
  AudioBlock,
  FileBlock,
  LinkBlock,
  SketchBlock,
  VideoBlock,
} from "@/editor-core/schema/mediaNodes";
import { SlashCommand } from "@/editor-core/slash/SlashCommand";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";

/**
 * The block-based document schema, expressed as a flat list of Tiptap
 * extensions. This file has zero React/DOM UI in it (aside from the node
 * views it wires up) so it can be unit-tested headlessly — see
 * editor-core/README.md.
 *
 * DragHandle (React) registers its own plugin at runtime; NodeRange is
 * required so dragged block ranges can be selected/moved.
 */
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

const SketchBlockViewExt = SketchBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(SketchBlockView, {
      as: "div",
      attrs: { draggable: "false" },
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement | null;
        const onSketch = Boolean(
          target?.closest?.("[data-sketch-interactive]"),
        );
        if (!onSketch) return false;
        // Native HTML5 drag on the node view would steal pen/eraser strokes.
        if (event.type === "dragstart" || event.type.startsWith("drag")) {
          event.preventDefault();
        }
        return true;
      },
    });
  },
});

const NativeSelectAll = Extension.create({
  name: "nativeSelectAll",
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      "Mod-a": () => this.editor.commands.selectAll(),
    };
  },
});

export const editorExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4] },
    link: { openOnClick: false, autolink: true },
    dropcursor: {
      color: "var(--primary)", // or "var(--primary)"
      width: 3,
      class: "notion-dropcursor", // optional, for CSS
    },
  }),
  NativeSelectAll,
    TextStyle,

    Color,
  
    Highlight.configure({
      multicolor: true,
    }),
  
    TextAlign.configure({
      types: ["heading", "paragraph"],
      defaultAlignment: "left",
    }),
  NodeRange,
  TaskList,
  TaskItem.configure({ nested: true }),
  ImageBlock,
  VideoBlockViewExt,
  AudioBlockViewExt,
  FileBlockViewExt,
  LinkBlockViewExt,
  SketchBlockViewExt,
  TableKit.configure({
    table: {
      resizable: true,
      HTMLAttributes: {
        class: "notion-table",
      },
    },
  }),
  Placeholder.configure({
    placeholder: ({ node }) =>
      node.type.name === "heading" ? "Heading" : 'Type "/" for commands…',
  }),
  SlashCommand,
];
