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

/** Offline sample pictures (small flat illustrations), so media renders without a network request. */
const DAWN_IMAGE =
  "data:image/png;base64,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";
const OCEAN_IMAGE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAAC0CAMAAADSOgUjAAAAPFBMVEX1+PG94f694P693vi03P6j0v+i0v+i0v6i0f+Zzf6RyPuQyPuQyPqNyf1NmfBIlO5EZO48f81EF6cKCho/uOiqAAAECElEQVR42u3ba3uiMBCG4UEIBlpB2f//Xxd7sN1rEXIGk+f92JYx3jAwUpQT8YpAACCAAAJIAAQQQAAJgAACCCABEEAAASQAAggggATAlwCsAHRCa5rqI6cGQPs0p0oeqQC05ful9zCsADTuXllI1QBo6FfJcgA0FJRnqQA02WYldWknQrHvX1lNVZigWPtV64ACoJ9faYLWLbzpV9iFRCqrGPiJZckXjzR2MQGsVVNORFuk7WoTQKuarx5R5mmVNvKTWqtiIq1FtDIE7FRbSmwAlWEHiygNIIDhAU07uKgeBhBAAAEEEMAkgO3ZGFADyBwYAVCbAp5bAPksHAHQtIcL6uA4gOVcQiwBZ0E62BOw4QD0ATRq4pLOgNaArTozRPsBbo0yRZ0AHQA3p+nz3n7q4IDrp8Fa7d3Ac4foYwPOgnqlf/c+AGfAU8qziDg1yZODUB3g+nE/R6ecA8TtPKNVvXD5PcL19w5YJTwE3QBnwU7V9b8nv/3b93HDo0knKK4bzn08i9WfObedbo8xvnyOWbo9POBMqLTuPqKPovcATNfE4rf592NHx8nXoJ/sOiJtZvn+pJTqEMwW8JRoJMgWMFUT5wuY6LZkfo/jPgDnYTDFI759Znn7+a9DkteTt9zyA1hd+vgvlzOgqASCWQMKgJ6ATXzBvAGFI9ATUC4A+gFGb+LcAaXjCPQDjD0MZg8YexjMH1BoYU/AuE1cAKDQwp6AUYfBIgBjDoNFAMZs4jIAI96WKQQw3jBYCKDQwp6A0YbBUgCjNXExgAKgJ2CkYbAcQOEI9ASM84muJMAoTVwSYJTb+0UBxhgGiwKMMQyWBSi0sCdg+CYuDFD6C4BegAKgJ2DoYXDxOdj7L94dct9u93p9t5K+7wKvTxZ+frm/StdZPy7c9W99t2+9y1Z+/0WQ9cnwf8bhp7jlLrkM+9br1+v178HXJ+NihvH2xzrTbRjHfetNFrkFWZ+sLHGarKqNw9P3m66em5/H+mRlicO9qOm+GFbfbrp6xoCB1idbi9ysed+Vm282XT1nP8f1yfYSh+H5wb3VaDvU8/FzWJ8YLtLyFzvWu5n4DcHWJxY7emEAcE68eiaCt3DrkzG/BPAzT46Ao/MJEMCv0+B6RgAPFAABBBBAAAmAAAIIIAEQwEwA3W/MDaXVk+tS3GreN7mWVm8Z0KHo89XlXU+C1Bw2FpdxPfGuublr864nfkXtVpdjPTGuuZirY/KpJ1fiFQABBBBAAAmAAAIIIAEQQAABJAACCCCAxBRw8XsA7vWm0urJ0y9TBFtd3vUkVFGjr/hlWE+ClDT/mnN29cS/6GSbrOqJX9HJNdnUk4l4BUAAAQQQQAIggAACSAAEEEAACYAAvlD+AiJewyCEcyGoAAAAAElFTkSuQmCC";
const FOREST_IMAGE =
  "data:image/png;base64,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";

/** "Type /a, /b or /c." with each command in code, so a section names what makes its blocks. */
function commands(names: string[], lead = "Type ", tail = "."): JSONContent {
  const content: JSONContent[] = [text(lead)];
  names.forEach((name, index) => {
    if (index > 0) content.push(text(index === names.length - 1 ? " or " : ", "));
    content.push(text(name, [{ type: "code" }]));
  });
  content.push(text(tail));
  return paragraph(content);
}

function listItem(type: "listItem" | "taskItem", value: string, attrs?: Record<string, unknown>): JSONContent {
  return { type, attrs, content: [paragraph([text(value)])] };
}

/** The demo's one footnote. The reference and the note share this id. */
const FOOTNOTE_ID = "starter-footnote";

/**
 * Starter document: a short tour with one example of every block, inline
 * node, and mark the slash menu (and `@`, `:`, `[[`) can insert. Each section
 * names the commands that make its blocks.
 */
export const DEFAULT_EDITOR_CONTENT: JSONContent = {
  type: "doc",
  content: [
    heading(1, "Welcome to Blockcn"),
    paragraph([
      text("blockcn is a block editor that lives in your own codebase. Everything below is a live example: click into it, change it, or drag it somewhere else. Press "),
      text("/", [{ type: "code" }]),
      text(" on any line to add a new block."),
    ]),
    {
      type: "callout",
      attrs: { emoji: "💡", color: "blue" },
      content: [
        paragraph([
          text("Select text to format it, drag the "),
          text("⠿", [{ type: "bold" }]),
          text(" handle to move a block, and Ctrl/⌘+click a link to open it."),
        ]),
      ],
    },

    heading(2, "Writing"),
    commands(["/text", "/h1", "/h2", "/h3"], "Start a paragraph or heading with "),
    paragraph([
      text("Text can be "),
      text("bold", [{ type: "bold" }]),
      text(", "),
      text("italic", [{ type: "italic" }]),
      text(", "),
      text("underlined", [{ type: "underline" }]),
      text(", "),
      text("struck out", [{ type: "strike" }]),
      text(", "),
      text("highlighted", [{ type: "highlight", attrs: { color: "var(--blockcn-highlight-yellow)" } }]),
      text(", "),
      text("coloured", [{ type: "textStyle", attrs: { color: "var(--blockcn-text-blue)" } }]),
      text(", or a "),
      text("link", [{ type: "link", attrs: { href: "https://tiptap.dev" } }]),
      text(". Chemists write H"),
      text("2", [{ type: "subscript" }]),
      text("O and mathematicians write x"),
      text("2", [{ type: "superscript" }]),
      text("."),
    ]),
    paragraph([
      text("Shift+Enter adds a line break"),
      { type: "hardBreak" },
      text("without starting a new paragraph."),
    ]),
    {
      type: "paragraph",
      attrs: { textAlign: "center" },
      content: [text("Centered paragraph, for when a line deserves the spotlight.", [{ type: "italic" }])],
    },

    heading(2, "Lists and tasks"),
    commands(["/bullet", "/numbered", "/todo"], "Make a list with "),
    heading(3, "Launch checklist"),
    {
      type: "taskList",
      content: [
        listItem("taskItem", "Design the block menu", { checked: true }),
        listItem("taskItem", "Ship drag and drop", { checked: true }),
        listItem("taskItem", "Write the docs", { checked: false }),
        listItem("taskItem", "Celebrate 🎉", { checked: false }),
      ],
    },
    heading(4, "Getting started"),
    {
      type: "orderedList",
      content: [
        listItem("listItem", "Press / on an empty line"),
        listItem("listItem", "Pick a block from the menu"),
        listItem("listItem", "Start typing"),
      ],
    },
    {
      type: "bulletList",
      content: [
        listItem("listItem", "Every paragraph, image and table is a block"),
        {
          type: "listItem",
          content: [
            paragraph([text("Lists nest with Tab")]),
            { type: "bulletList", content: [listItem("listItem", "and come back out with Shift+Tab")] },
          ],
        },
      ],
    },

    heading(2, "Callouts, toggles, quotes and code"),
    commands(["/callout", "/toggle", "/quote", "/code", "/separator"], "Group and set apart content with "),
    {
      type: "callout",
      attrs: { emoji: "🚀", color: "green" },
      content: [paragraph([text("Callouts draw the eye. Pick their emoji and colour from the block itself.")])],
    },
    {
      type: "toggle",
      attrs: { open: true },
      content: [
        paragraph([text("Where is my document stored?")]),
        paragraph([text("Wherever you put it. The editor hands you the document as JSON, and your app decides where it goes.")]),
      ],
    },
    {
      type: "blockquote",
      content: [paragraph([text("Simplicity is prerequisite for reliability. — Edsger W. Dijkstra")])],
    },
    {
      type: "codeBlock",
      attrs: { language: "typescript" },
      content: [
        text(`function greet(name: string) {\n  return \`Hello, \${name}!\`;\n}`),
      ],
    },
    { type: "horizontalRule" },

    heading(2, "Tables, columns and math"),
    commands(["/table", "/columns", "/math", "/excalidraw"], "Lay out and calculate with "),
    {
      type: "table",
      content: [
        tableRow(tableCell("tableHeader", "Block"), tableCell("tableHeader", "Markdown shortcut")),
        tableRow(tableCell("tableCell", "Heading 1"), tableCell("tableCell", "# then space")),
        tableRow(tableCell("tableCell", "Bullet list"), tableCell("tableCell", "- then space")),
        tableRow(tableCell("tableCell", "To-do list"), tableCell("tableCell", "[] then space")),
        tableRow(tableCell("tableCell", "Separator"), tableCell("tableCell", "---")),
      ],
    },
    {
      type: "columns",
      content: [
        {
          type: "column",
          attrs: { width: 50 },
          content: [paragraph([text("Columns sit side by side. Drag the gap between them to resize.")])],
        },
        {
          type: "column",
          attrs: { width: 50 },
          content: [paragraph([text("Each column holds any blocks you like, even other lists and images.")])],
        },
      ],
    },
    {
      type: "paragraph",
      content: [
        text("Inline math like "),
        { type: "inlineMath", attrs: { latex: "a^2+b^2=c^2" } },
        text(" sits in a sentence, and a math block gets a line of its own. Click a formula to edit it."),
      ],
    },
    { type: "blockMath", attrs: { latex: "e^{i\\pi} + 1 = 0" } },
    { type: "excalidrawBlock" },

    heading(2, "Media"),
    commands(["/image", "/gallery", "/video", "/audio", "/file", "/link", "/embed"], "Bring in media with "),
    {
      type: "gallery",
      attrs: {
        images: [
          { src: DAWN_IMAGE, alt: "Mountains at dawn" },
          { src: OCEAN_IMAGE, alt: "A sailboat at sea" },
        ],
      },
    },
    {
      type: "videoBlock",
      attrs: { src: "https://www.youtube.com/watch?v=jNQXAC9IVRw" },
    },
    {
      type: "image",
      attrs: { src: FOREST_IMAGE, alt: "Forest" ,width: 900, height: 300, align: "left" },
    },
    {
      type: "audioBlock",
      attrs: { src: "https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3", align:"left" },
    },
    {
      type: "fileBlock",
      attrs: {
        src: "https://example.com/notes.txt",
        name: "notes.txt",
        size: 2048,
        mimeType: "text/plain",
        align: "left"
      },
    },
    { type: "linkBlock", attrs: { src: "https://tiptap.dev", align: "left" } },
    {
      type: "embedFrame",
      attrs: { src: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3532.2192281806306!2d85.34623757526249!3d27.710516725352043!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39eb191aaaaaaaab%3A0x424c7d0a60df9091!2sPashupatinath%20Temple!5e0!3m2!1sen!2snp!4v1795792131560!5m2!1sen!2snp", width: 600, height: 450, style: "border:0;", allowfullscreen: "", loading: "lazy", referrerpolicy: "strict-origin-when-cross-origin" },
    },

    heading(2, "Mentions, emoji, pages and footnotes"),
    paragraph([
      text("Type "),
      text("@", [{ type: "code" }]),
      text(" to mention "),
      { type: "mention", attrs: { id: "ada", label: "Ada Lovelace" } },
      text(", "),
      text(":", [{ type: "code" }]),
      text(" for an emoji ✨, "),
      text("[[", [{ type: "code" }]),
      text(" to link a page like "),
      { type: "pageMention", attrs: { id: "notes", title: "Notes", icon: "📝" } },
      text(", and Ctrl/⌘+Alt+N to add a footnote"),
      { type: "footnoteReference", attrs: { id: FOOTNOTE_ID } },
      text("."),
    ]),
    { type: "pageLink", attrs: { id: "welcome", title: "Welcome", icon: "📄" } },
    heading(2, "Write with AI"),
    commands(["/"], "Press ", " and choose Ask AI, or select some text and press Ask AI, to draft, rewrite, summarise or continue."),

    {
      type: "footnote",
      attrs: { id: FOOTNOTE_ID },
      content: [paragraph([text("Footnotes gather at the end of the page, numbered in order.")])],
    },
  ],
};
