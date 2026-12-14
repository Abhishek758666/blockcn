import type { Editor } from "@tiptap/core";
import { loadMarkdownManager, markdownManagerFor, parseMarkdown } from "../../editor-core/markdown/manager";

/** Replaces the document with Markdown parsed by the editor's schema. */
export function importMarkdown(editor: Editor, markdown: string) {
  const apply = () => {
    const json = parseMarkdown(editor.extensionManager.extensions, markdown, editor.schema);
    if (json && !editor.isDestroyed) editor.commands.setContent(json);
  };
  if (markdownManagerFor(editor.extensionManager.extensions)) apply();
  else void loadMarkdownManager().then(apply);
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
