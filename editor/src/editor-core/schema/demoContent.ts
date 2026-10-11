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
      text("highlight", [{ type: "highlight", attrs: { color: "var(--blockcn-highlight-yellow)" } }]),
      text(", "),
      text("color", [{ type: "textStyle", attrs: { color: "var(--blockcn-text-blue)" } }]),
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
  ],
};
