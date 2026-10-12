import { Extension, type Editor } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { isEditorLocked } from "@/editor-core/lock/EditorLock";

/**
 * True when plain text is clearly Markdown: two different kinds of Markdown
 * syntax, or one that rarely shows up by accident (a fence, a table, a link or
 * image, a list of at least two items). One `# heading` or `- item` alone is
 * not enough, since code comments and plain notes look like that.
 */
export function looksLikeMarkdown(text: string): boolean {
  const sample = text.trim();
  if (sample.length < 2) return false;
  const strong =
    /^(?:```|~~~)/m.test(sample) ||
    /^[ \t]*\|.+\|[ \t]*\n[ \t]*\|?[ \t]*:?-{1,}/m.test(sample) ||
    /\[[^\]\n]+\]\([^)\s]+\)/.test(sample) ||
    (sample.match(/^[ \t]*[-*+]\s+\S/gm)?.length ?? 0) >= 2 ||
    (sample.match(/^[ \t]*\d+[.)]\s+\S/gm)?.length ?? 0) >= 2;
  if (strong) return true;
  const signals = [
    /^#{1,6}\s+\S/m, // heading
    /^>\s+\S/m, // quote
    /^[ \t]*(?:[-*+]|\d+[.)])\s+\S/m, // a single list item
    /(\*\*|__)(?=\S)[^\n]+?\S\1/, // bold
    /(?:^|[^`])`[^`\n]+`(?!`)/, // inline code
    /^(?:-{3,}|\*{3,}|_{3,})\s*$/m, // rule
  ];
  return signals.filter((signal) => signal.test(sample)).length >= 2;
}

const CODE_LINE = [
  /^\s*(?:import|from|def|class|return|if|elif|else|for|while|try|except|with|async|await|function|const|let|var|export|package|fn|pub|use|struct|impl|func|public|private|protected|static|void|int|echo|set|cd|then|fi|do|done|case|esac)\b/,
  /^#!/, // shebang
  /^\s*#include\b/,
  /[;{}]\s*$/,
  /\)\s*(?::|=>|\{)?\s*$/,
  /^\s*(?:\/\/|\/\*|\*\s|--\s)/, // comments
  /\b\w+\s*=\s*[^=]/,
];

/**
 * True when plain text reads as source code: most non-empty lines are
 * indented or look like code (keywords, braces, semicolons, calls, comments).
 */
export function looksLikeCode(text: string): boolean {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return false;
  const codeLike = lines.filter((line) => /^(?:\t| {2,})\S/.test(line) || CODE_LINE.some((re) => re.test(line)));
  return codeLike.length / lines.length >= 0.6;
}

/** VS Code puts `{ mode: "<language>" }` in a `vscode-editor-data` clipboard entry. */
function vscodeLanguage(data: DataTransfer): string | null | undefined {
  const raw = data.getData("vscode-editor-data");
  if (!raw) return undefined;
  try {
    const mode = (JSON.parse(raw) as { mode?: unknown }).mode;
    return typeof mode === "string" && mode && mode !== "plaintext" ? mode : null;
  } catch {
    return null;
  }
}

function insertCodeBlock(editor: Editor, text: string, language: string | null): boolean {
  if (!editor.schema.nodes.codeBlock) return false;
  const code = text.replace(/\r\n/g, "\n").replace(/\n$/, "");
  return editor
    .chain()
    .insertContent({ type: "codeBlock", attrs: { language }, content: code ? [{ type: "text", text: code }] : [] })
    .run();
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

/** How long after Mod-Shift-V the next paste is treated as "paste as plain text". */
const PLAIN_PASTE_WINDOW_MS = 1000;

/**
 * Plain-text pastes: code (from VS Code, or text that reads as code) becomes a
 * code block; text that is clearly Markdown becomes document nodes. Mod-Shift-V
 * skips both and pastes the text as is.
 */
export const MarkdownPaste = Extension.create({
  name: "markdownPaste",

  addProseMirrorPlugins() {
    const editor = this.editor;
    let plainPasteUntil = 0;
    return [
      new Plugin({
        props: {
          handleKeyDown(_view, event) {
            if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "v") {
              plainPasteUntil = Date.now() + PLAIN_PASTE_WINDOW_MS;
            }
            return false;
          },
          handlePaste(view, event) {
            const plainPaste =
              Date.now() < plainPasteUntil ||
              // ProseMirror tracks Shift for its own plain-text paste.
              Boolean((view as unknown as { input?: { shiftKey?: boolean } }).input?.shiftKey);
            plainPasteUntil = 0;
            if (plainPaste) return false;
            if (isEditorLocked(editor.state)) return false;
            if (editor.isActive("codeBlock") || editor.isActive("code")) return false;
            const data = event.clipboardData;
            if (!data) return false;
            const text = data.getData("text/plain");
            if (!text) return false;
            const vscode = vscodeLanguage(data);
            // A word or line copied from VS Code is just text; several lines are code.
            if (vscode !== undefined && !text.trim().includes("\n")) return false;
            if (vscode !== undefined || (looksLikeCode(text) && !looksLikeMarkdown(text))) {
              return insertCodeBlock(editor, text, vscode ?? null);
            }
            if (!looksLikeMarkdown(text)) return false;
            if (richHtmlPaste(data.getData("text/html"))) return false;
            return insertMarkdown(editor, text);
          },
        },
      }),
    ];
  },
});
