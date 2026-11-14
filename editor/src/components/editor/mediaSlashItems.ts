import { AppWindow, AudioLines, File, Image as ImageIcon, Images, Link2, Video } from "lucide-react";
import {
  SLASH_CATEGORY_MEDIA,
  SLASH_CATEGORY_ORDER,
  insertAtomBlock,
  type SlashCategory,
  type SlashItem,
} from "../../editor-core/slash/items";

function mediaItem(
  id: string,
  nodeType: "image" | "videoBlock" | "audioBlock" | "fileBlock" | "linkBlock" | "embedFrame" | "gallery",
  overrides: Pick<SlashItem, "label" | "description" | "keywords" | "icon">,
): SlashItem {
  return {
    id,
    type: null,
    category: SLASH_CATEGORY_MEDIA,
    ...overrides,
    command: (editor, range) =>
      insertAtomBlock(editor, range, nodeType, { src: null }),
  };
}

/** Slash menu entries contributed by media-blocks — merge into `createEditorExtensions({ slashCategories })`. */
export const MEDIA_SLASH_CATEGORY: SlashCategory = {
  id: SLASH_CATEGORY_MEDIA,
  title: "Media",
  order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_MEDIA],
  items: [
    mediaItem("image", "image", {
      label: "Image",
      description: "Embed an image from a URL",
      keywords: ["image", "picture", "img", "media"],
      icon: ImageIcon,
    }),
    mediaItem("gallery", "gallery", {
      label: "Gallery",
      description: "A grid of images",
      keywords: ["gallery", "album", "grid", "photos"],
      icon: Images,
    }),
    mediaItem("video", "videoBlock", {
      label: "Video",
      description: "Embed a video from a URL",
      keywords: ["video", "youtube", "vimeo", "mp4", "media"],
      icon: Video,
    }),
    mediaItem("audio", "audioBlock", {
      label: "Audio",
      description: "Embed audio from a URL",
      keywords: ["audio", "sound", "mp3", "music", "media"],
      icon: AudioLines,
    }),
    mediaItem("file", "fileBlock", {
      label: "File",
      description: "Embed a file from a URL",
      keywords: ["file", "attachment", "pdf", "document", "media"],
      icon: File,
    }),
    mediaItem("embed", "embedFrame", {
      label: "Embed",
      description: "Embed a page from an allowed site",
      keywords: ["embed", "iframe", "frame"],
      icon: AppWindow,
    }),
    mediaItem("link", "linkBlock", {
      label: "Link",
      description: "Embed a bookmark from a URL",
      keywords: ["link", "url", "bookmark", "anchor", "media"],
      icon: Link2,
    }),
  ],
};
