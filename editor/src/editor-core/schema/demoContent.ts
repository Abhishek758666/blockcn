import type { JSONContent } from "@tiptap/core";

function text(value: string, marks?: JSONContent["marks"]): JSONContent {
  return marks?.length
    ? { type: "text", text: value, marks }
    : { type: "text", text: value };
}

function paragraph(
  content: JSONContent[],
  attrs?: Record<string, unknown>,
): JSONContent {
  return { type: "paragraph", attrs, content };
}

function heading(level: 1 | 2 | 3 | 4, value: string): JSONContent {
  return {
    type: "heading",
    attrs: { level },
    content: [text(value)],
  };
}

function tableCell(kind: "tableHeader" | "tableCell", value: string): JSONContent {
  return { type: kind, content: [paragraph([text(value)])] };
}

function tableRow(...cells: JSONContent[]): JSONContent {
  return { type: "tableRow", content: cells };
}

/** Offline stand-in so the image block renders without a network request. */
const GALLERY_IMAGE =
  "data:image/png;base64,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";

/**
 * Starter document with one example of every block and inline mark in the
 * demo schema: core blocks plus table, media, math, columns, mentions,
 * contents, and the whiteboard.
 */
export const DEFAULT_EDITOR_CONTENT: JSONContent = {
  type: "doc",
  content: [
    heading(1, "Node gallery"),
    paragraph([
      text("Type "),
      text("/", [{ type: "code" }]),
      text(" for commands, or edit any of these examples. This paragraph uses "),
      text("bold", [{ type: "bold" }]),
      text(", "),
      text("italic", [{ type: "italic" }]),
      text(", "),
      text("strike", [{ type: "strike" }]),
      text(", "),
      text("underline", [{ type: "underline" }]),
      text(", "),
      text("sub", [{ type: "subscript" }]),
      text(", "),
      text("sup", [{ type: "superscript" }]),
      text(", "),
      text("highlight", [{ type: "highlight", attrs: { color: "var(--blockcn-highlight-yellow)" } }]),
      text(", "),
      text("color", [{ type: "textStyle", attrs: { color: "var(--blockcn-text-blue)" } }]),
      text(", and a "),
      text("link", [{ type: "link", attrs: { href: "https://tiptap.dev" } }]),
      text("."),
    ]),
    paragraph([
      text("A hard break stays inside one paragraph."),
      { type: "hardBreak" },
      text("This is the next line."),
    ]),

    heading(2, "Headings"),
    heading(3, "Heading 3"),
    heading(4, "Heading 4"),
    {
      type: "paragraph",
      attrs: { textAlign: "center" },
      content: [text("Centered paragraph (text align).")],
    },

    heading(2, "Lists"),
    {
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [paragraph([text("Bullet list item")])],
        },
        {
          type: "listItem",
          content: [
            paragraph([text("Nested bullets")]),
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [paragraph([text("Child item")])],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      type: "orderedList",
      content: [
        {
          type: "listItem",
          content: [paragraph([text("Numbered item one")])],
        },
        {
          type: "listItem",
          content: [paragraph([text("Numbered item two")])],
        },
      ],
    },
    {
      type: "taskList",
      content: [
        {
          type: "taskItem",
          attrs: { checked: true },
          content: [paragraph([text("Checked to-do")])],
        },
        {
          type: "taskItem",
          attrs: { checked: false },
          content: [paragraph([text("Open to-do")])],
        },
      ],
    },

    heading(2, "Quote, callout, toggle, code, divider"),
    {
      type: "callout",
      attrs: { emoji: "💡", color: "yellow" },
      content: [paragraph([text("A callout keeps an emoji, a colour and nested blocks.")])],
    },
    {
      type: "toggle",
      attrs: { open: true },
      content: [
        paragraph([text("Toggle summary")]),
        paragraph([text("Hidden when the toggle is closed.")]),
      ],
    },
    {
      type: "blockquote",
      content: [
        paragraph([text("A quote block for callouts and citations.")]),
      ],
    },
    {
      type: "codeBlock",
      attrs: { language: "typescript" },
      content: [
        text(`function greet(name: string) {\n  return \`Hello, \${name}\`;\n}`),
      ],
    },
    { type: "horizontalRule" },

    heading(2, "Math, columns, mention"),
    {
      type: "paragraph",
      content: [
        text("Inline "),
        { type: "inlineMath", attrs: { latex: "a^2+b^2=c^2" } },
        text(" and "),
        { type: "mention", attrs: { id: "ada", label: "Ada Lovelace" } },
        text("."),
      ],
    },
    { type: "blockMath", attrs: { latex: "E = mc^2" } },
    {
      type: "columns",
      content: [
        {
          type: "column",
          attrs: { width: 50 },
          content: [paragraph([text("Left column")])],
        },
        {
          type: "column",
          attrs: { width: 50 },
          content: [paragraph([text("Right column")])],
        },
      ],
    },
    { type: "tocBlock" },

    heading(2, "Table"),
    {
      type: "table",
      content: [
        tableRow(tableCell("tableHeader", "Name"), tableCell("tableHeader", "Role")),
        tableRow(tableCell("tableCell", "Ada"), tableCell("tableCell", "Mathematician")),
      ],
    },

    heading(2, "Media"),
    {
      type: "image",
      attrs: { src: GALLERY_IMAGE, alt: "Blue panel", caption: "Image with a caption" },
    },
    {
      type: "videoBlock",
      attrs: { src: "https://www.youtube.com/watch?v=jNQXAC9IVRw" },
    },
    {
      type: "audioBlock",
      attrs: { src: "https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3" },
    },
    {
      type: "fileBlock",
      attrs: {
        src: "https://example.com/notes.txt",
        name: "notes.txt",
        size: 2048,
        mimeType: "text/plain",
      },
    },
    { type: "linkBlock", attrs: { src: "https://tiptap.dev" } },
    { type: "embedFrame", attrs: { src: "https://example.com" } },

    heading(2, "Whiteboard"),
    { type: "excalidrawBlock" },
  ],
};
