import { Extension, type Editor } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { isEditorLocked } from "@/editor-core/lock/EditorLock";

/** True when plain text is structured like Markdown rather than a sentence. */
export function looksLikeMarkdown(text: string): boolean {
  const sample = text.trim();
  if (sample.length < 2) return false;
  if (/^```/m.test(sample) || /^~~~/m.test(sample)) return true;
  if (/^#{1,6}\s+\S/m.test(sample)) return true;
  if (/^>\s+\S/m.test(sample)) return true;
  if (sample.includes("\n") && /^[ \t]*[-*+]\s+\S/m.test(sample)) return true;
  if (sample.includes("\n") && /^[ \t]*\d+\.\s+\S/m.test(sample)) return true;
  if (sample.includes("\n") && /^[ \t]*\|.+\|[ \t]*$/m.test(sample)) return true;
  if (/\[[^\]\n]+\]\(https?:[^)\s]+\)/.test(sample)) return true;
  if (/!\[[^\]]*\]\([^)\s]+\)/.test(sample)) return true;
  return false;
}

function richHtmlPaste(html: string): boolean {
  if (!html.trim()) return false;
  return /<(?:a|strong|em|h[1-6]|ul|ol|table|img|pre|code|blockquote)\b/i.test(html);
}

function insertMarkdown(editor: Editor, text: string): boolean {
  try {
    return editor.chain().insertContent(text, { contentType: "markdown" }).run();
  } catch {
    return false;
  }
}

/** Turns a plain-text paste that looks like Markdown into document nodes. */
export const MarkdownPaste = Extension.create({
  name: "markdownPaste",

  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin({
        props: {
          handlePaste(_view, event) {
            if (isEditorLocked(editor.state)) return false;
            if (editor.isActive("codeBlock") || editor.isActive("code")) return false;
            const data = event.clipboardData;
            if (!data) return false;
            const text = data.getData("text/plain");
            if (!text || !looksLikeMarkdown(text)) return false;
            if (richHtmlPaste(data.getData("text/html"))) return false;
            return insertMarkdown(editor, text);
          },
        },
      }),
    ];
  },
});
