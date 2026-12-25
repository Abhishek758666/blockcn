import type { Editor, JSONContent } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { DEFAULT_EDITOR_CONTENT } from "@/components/editor/useEditor";

const paragraph = (text: string): JSONContent => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});

const listItem = (text: string): JSONContent => ({
  type: "listItem",
  content: [paragraph(text)],
});

/** A short document that works with every combination of docs add-ons. */
export const PREVIEW_CONTENT: JSONContent = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Welcome to Blockcn" }] },
    paragraph("This page is yours to edit. Try changing the title or adding a few notes."),
    {
      type: "callout",
      attrs: { emoji: "💡", color: "yellow" },
      content: [paragraph("Type / on an empty line to insert a block.")],
    },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Try it out" }] },
    {
      type: "bulletList",
      content: [
        listItem("Select a few words to format them."),
        listItem("Drag a block by its handle to move it."),
      ],
    },
    paragraph("Start a plan for your next project."),
    {
      type: "orderedList",
      content: [listItem("Write down your goal."), listItem("Choose one small step to take today.")],
    },
    {
      type: "callout",
      attrs: { emoji: "✏️", color: "blue" },
      content: [paragraph("Click the icon to change it.")],
    },
  ],
};

/** The playground's cover image, served from `public/`. */
export const DEMO_COVER_SRC = `${import.meta.env.BASE_URL}og.webp`;

/**
 * The playground's starter document: the library's DEFAULT_EDITOR_CONTENT
 * with a cover image on top. The cover is a file of this site, so it stays out
 * of DEFAULT_EDITOR_CONTENT, which ships through the registry.
 */
export const DEMO_EDITOR_CONTENT: JSONContent = {
  ...DEFAULT_EDITOR_CONTENT,
  content: withTextBetweenTableAndColumns([
    {
      type: "image",
      attrs: {
        src: DEMO_COVER_SRC,
        alt: "Blockcn: the block editor you own, built on Tiptap and shadcn/ui",
      },
    },
    ...(DEFAULT_EDITOR_CONTENT.content ?? []),
  ]),
};

/** A paragraph between the sample table and the sample columns. */
function withTextBetweenTableAndColumns(content: JSONContent[]): JSONContent[] {
  const table = content.findIndex((node) => node.type === "table");
  const columns = content.findIndex((node, index) => index > table && node.type === "columns");
  if (table === -1 || columns === -1) return content;
  const next = content.slice();
  next.splice(columns, 0, {
    type: "paragraph",
    content: [
      {
        type: "text",
        text: "Columns split the page into side-by-side writing. Each column can hold any blocks, and you can drag the gap between them to resize.",
      },
    ],
  });
  return next;
}

/**
 * Puts the caret on the first line below the cover. The default selection is
 * the document's first node, which would open the cover's image toolbar
 * before anyone clicks it. Does not focus the editor.
 */
export function startBelowCover(editor: Editor | null | undefined) {
  if (!editor || editor.isDestroyed) return;
  const { doc } = editor.state;
  const first = doc.firstChild;
  if (!first || first.type.name !== "image") return;
  const selection = TextSelection.near(doc.resolve(first.nodeSize));
  editor.view.dispatch(editor.state.tr.setSelection(selection).setMeta("addToHistory", false));
}
