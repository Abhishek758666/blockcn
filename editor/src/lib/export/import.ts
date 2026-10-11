import type { Editor } from "@tiptap/core";

/** Replaces the document with Markdown parsed by the editor's schema. */
export function importMarkdown(editor: Editor, markdown: string) {
  editor.commands.setContent(markdown, { contentType: "markdown" });
}

/** Replaces the document with HTML parsed by the editor's schema. */
export function importHTML(editor: Editor, html: string) {
  editor.commands.setContent(html, { contentType: "html" });
}

/** `.html` / `.htm` files are HTML. Everything else this menu accepts is Markdown. */
export function importDocumentFile(editor: Editor, file: File, text: string) {
  const name = file.name.toLowerCase();
  if (name.endsWith(".html") || name.endsWith(".htm")) importHTML(editor, text);
  else importMarkdown(editor, text);
}
