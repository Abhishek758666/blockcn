/**
 * Block type identifiers used across the side menu, slash menu, and
 * "turn into" conversions. Keep this in sync with the extensions
 * registered in `extensions.ts`.
 */
export type BlockType =
  | "paragraph"
  | "heading1"
  | "heading2"
  | "heading3"
  | "heading4"
  | "bulletList"
  | "orderedList"
  | "taskList"
  | "blockquote"
  | "codeBlock"
  | "horizontalRule"
  | "image"
  | "video"
  | "audio"
  | "file"
  | "link"
  | "table"
  | "excalidraw";

export interface BlockTypeMeta {
  type: BlockType;
  label: string;
  description: string;
  keywords: string[];
}

export const BLOCK_TYPE_META: Record<BlockType, BlockTypeMeta> = {
  paragraph: {
    type: "paragraph",
    label: "Paragraph",
    description: "Just start writing with plain text",
    keywords: ["text", "paragraph", "basic"],
  },
  heading1: {
    type: "heading1",
    label: "Heading 1",
    description: "Big section heading",
    keywords: ["h1", "heading", "title", "basic"],
  },
  heading2: {
    type: "heading2",
    label: "Heading 2",
    description: "Medium section heading",
    keywords: ["h2", "heading", "subtitle", "basic"],
  },
  heading3: {
    type: "heading3",
    label: "Heading 3",
    description: "Small section heading",
    keywords: ["h3", "heading", "basic"],
  },
  heading4: {
    type: "heading4",
    label: "Heading 4",
    description: "Smallest section heading",
    keywords: ["h4", "heading", "basic"],
  },
  bulletList: {
    type: "bulletList",
    label: "Bullet list",
    description: "Create a simple bullet list",
    keywords: ["ul", "bullet", "list", "basic"],
  },
  orderedList: {
    type: "orderedList",
    label: "Numbered list",
    description: "Create a list with numbering",
    keywords: ["ol", "ordered", "number", "list", "basic"],
  },
  taskList: {
    type: "taskList",
    label: "To-do list",
    description: "Track tasks with checkboxes",
    keywords: ["todo", "task", "checkbox", "check", "basic"],
  },
  blockquote: {
    type: "blockquote",
    label: "Quote",
    description: "Capture a quote or callout",
    keywords: ["quote", "blockquote", "basic"],
  },
  codeBlock: {
    type: "codeBlock",
    label: "Code",
    description: "Capture a code snippet",
    keywords: ["code", "snippet", "basic"],
  },
  horizontalRule: {
    type: "horizontalRule",
    label: "Separator",
    description: "Visually divide blocks",
    keywords: ["divider", "hr", "separator", "basic"],
  },
  image: {
    type: "image",
    label: "Image",
    description: "Embed an image from a URL",
    keywords: ["image", "picture", "img", "media"],
  },
  video: {
    type: "video",
    label: "Video",
    description: "Embed a video from a URL",
    keywords: ["video", "youtube", "vimeo", "mp4", "media"],
  },
  audio: {
    type: "audio",
    label: "Audio",
    description: "Embed audio from a URL",
    keywords: ["audio", "sound", "mp3", "music", "media"],
  },
  file: {
    type: "file",
    label: "File",
    description: "Embed a file from a URL",
    keywords: ["file", "attachment", "pdf", "document", "media"],
  },
  link: {
    type: "link",
    label: "Link",
    description: "Embed a bookmark from a URL",
    keywords: ["link", "url", "bookmark", "anchor", "basic"],
  },
  table: {
    type: "table",
    label: "Table",
    description: "Insert a table",
    keywords: ["table", "grid", "spreadsheet", "advanced"],
  },
  excalidraw: {
    type: "excalidraw",
    label: "Excalidraw",
    description: "Draw diagrams and wireframes",
    keywords: [
      "excalidraw",
      "whiteboard",
      "diagram",
      "draw",
      "wireframe",
      "advanced",
    ],
  },
};
