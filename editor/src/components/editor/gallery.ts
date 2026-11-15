import { Node, mergeAttributes } from "@tiptap/core";
import { markdownDestination, markdownLabel, safeUrl } from "../../lib/mediaUrl";

export interface GalleryImage {
  src: string;
  alt: string;
}

function galleryImages(value: unknown): GalleryImage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const src = "src" in entry && typeof entry.src === "string" ? entry.src : "";
    if (!src || !(src.startsWith("blob:") || safeUrl(src))) return [];
    const alt = "alt" in entry && typeof entry.alt === "string" ? entry.alt : "";
    return [{ src, alt }];
  });
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    gallery: {
      /** Moves one gallery image. One step, so undo puts it back. */
      moveGalleryImage: (pos: number, from: number, to: number) => ReturnType;
    };
  }
}

export const Gallery = Node.create({
  name: "gallery",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      images: {
        default: [] as GalleryImage[],
        parseHTML: (element) => {
          try {
            return galleryImages(JSON.parse(element.getAttribute("data-images") ?? "[]"));
          } catch {
            return [];
          }
        },
        renderHTML: (attributes) => ({ "data-images": JSON.stringify(galleryImages(attributes.images)) }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-gallery]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-gallery": "" })];
  },

  renderMarkdown(node) {
    return galleryMarkdown(galleryImages(node.attrs?.images));
  },

  addCommands() {
    return {
      moveGalleryImage:
        (pos, from, to) =>
        ({ tr }) => {
          const node = tr.doc.nodeAt(pos);
          if (!node || node.type.name !== this.name) return false;
          const images = galleryImages(node.attrs.images);
          if (from < 0 || to < 0 || from >= images.length || to >= images.length || from === to) return false;
          const next = images.slice();
          const [moved] = next.splice(from, 1);
          if (!moved) return false;
          next.splice(to, 0, moved);
          tr.setNodeMarkup(pos, undefined, { ...node.attrs, images: next });
          return true;
        },
    };
  },
});

export function galleryMarkdown(images: GalleryImage[]): string {
  return images.map((image) => `![${markdownLabel(image.alt)}](${markdownDestination(image.src)})`).join("\n");
}
