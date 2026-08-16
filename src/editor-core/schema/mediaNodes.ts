import { Node, mergeAttributes } from "@tiptap/core";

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
};

/** Block embeds. Names avoid native HTML `video` / `audio` tags. */
export const VideoBlock = Node.create({
  name: "videoBlock",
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
});

export const AudioBlock = Node.create({
  name: "audioBlock",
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
});

export const FileBlock = Node.create({
  name: "fileBlock",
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
      align: mediaAttributes.align,
      background: mediaAttributes.background,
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
});

export const LinkBlock = Node.create({
  name: "linkBlock",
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
});

/** Freehand drawing surface. Paths persist as JSON in `data-paths`. */
export const SketchBlock = Node.create({
  name: "sketchBlock",
  group: "block",
  /** Reorder via the side-menu grip; native drag on the node steals drawing. */
  draggable: false,
  selectable: true,

  addAttributes() {
    return {
      paths: {
        default: "[]",
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-paths") || "[]",
        renderHTML: (attributes: { paths?: string }) =>
          attributes.paths && attributes.paths !== "[]"
            ? { "data-paths": attributes.paths }
            : {},
      },
      strokeColor: {
        default: "#171717",
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-stroke-color") ?? "#171717",
        renderHTML: (attributes: { strokeColor?: string }) => ({
          "data-stroke-color": attributes.strokeColor,
        }),
      },
      strokeWidth: {
        default: 4,
        parseHTML: (element: HTMLElement) => {
          const value = element.getAttribute("data-stroke-width");
          return value ? Number(value) : 4;
        },
        renderHTML: (attributes: { strokeWidth?: number }) => ({
          "data-stroke-width": attributes.strokeWidth,
        }),
      },
      align: mediaAttributes.align,
      background: mediaAttributes.background,
    };
  },

  parseHTML() {
    return [
      { tag: 'div[data-type="sketchBlock"]' },
      { tag: 'div[data-type="sketch"]' },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-type": "sketchBlock" }, HTMLAttributes),
    ];
  },
});
