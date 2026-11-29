/**
 * Open block id. Core blocks are `CoreBlockType`; addons can use any string.
 * The side menu's "Turn into" list is a `TurnIntoItem` registry, not this type.
 */
export type BlockType = string;

export interface BlockTypeMeta {
  type: string;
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
    description: "Smaller section heading",
    keywords: ["h4", "heading", "basic"],
  },
  heading5: {
    type: "heading5",
    label: "Heading 5",
    description: "Small section heading",
    keywords: ["h5", "heading", "basic"],
  },
  heading6: {
    type: "heading6",
    label: "Heading 6",
    description: "Smallest section heading",
    keywords: ["h6", "heading", "basic"],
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
  callout: {
    type: "callout",
    label: "Callout",
    description: "Highlight a note with an emoji",
    keywords: ["callout", "note", "aside", "basic"],
  },
  toggle: {
    type: "toggle",
    label: "Toggle",
    description: "A collapsible block",
    keywords: ["toggle", "collapse", "details", "basic"],
  },
  horizontalRule: {
    type: "horizontalRule",
    label: "Separator",
    description: "Visually divide blocks",
    keywords: ["divider", "hr", "separator", "basic"],
  },
};

/** Ids that `BLOCK_TYPE_META` and the core slash items know about. */
export type CoreBlockType = keyof typeof BLOCK_TYPE_META;
