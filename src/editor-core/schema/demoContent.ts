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

function cell(
  value: string,
  type: "tableHeader" | "tableCell" = "tableCell",
): JSONContent {
  return {
    type,
    content: [paragraph([text(value)])],
  };
}

/**
 * Starter document with one example of every block and inline mark
 * registered in the editor schema.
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
      text("highlight", [{ type: "highlight", attrs: { color: "#fef08a" } }]),
      text(", "),
      text("color", [{ type: "textStyle", attrs: { color: "#2563eb" } }]),
      text(", and a "),
      text("link", [{ type: "link", attrs: { href: "https://tiptap.dev" } }]),
      text("."),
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

    heading(2, "Quote, code, divider"),
    {
      type: "blockquote",
      content: [
        paragraph([text("A quote block for callouts and citations.")]),
      ],
    },
    {
      type: "codeBlock",
      attrs: { language: "ts" },
      content: [
        text(`function greet(name: string) {\n  return \`Hello, \${name}\`;\n}`),
      ],
    },
    { type: "horizontalRule" },

    heading(1, "Media"),
    paragraph([
      text("Image, video, audio, file, and link blocks — click to select, then use the media toolbar."),
    ]),
    {
      type: "image",
      attrs: {
        src: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=960&q=80",
        alt: "Mountain landscape",
        align: "center",
      },
    },
    {
      type: "videoBlock",
      attrs: {
        src: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
        align: "center",
      },
    },
    {
      type: "audioBlock",
      attrs: {
        src: "https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3",
        align: "center",
      },
    },
    {
      type: "fileBlock",
      attrs: {
        src: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
        name: "dummy.pdf",
        align: "center",
      },
    },
    {
      type: "linkBlock",
      attrs: {
        src: "https://tiptap.dev",
        align: "center",
      },
    },

    heading(1, "Advanced"),
    paragraph([text("Table and Excalidraw whiteboard.")]),
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [
            cell("Block", "tableHeader"),
            cell("Insert with", "tableHeader"),
          ],
        },
        {
          type: "tableRow",
          content: [cell("Heading 1"), cell("/heading")],
        },
        {
          type: "tableRow",
          content: [cell("Table"), cell("/table")],
        },
      ],
    },
    {
      type: "excalidrawBlock",
      attrs: {
        scene: '{"elements":[],"appState":{},"files":{}}',
        align: "center",
      },
    },
  ],
};
