import { Extension, type Editor } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { isEditorLocked } from "../lock/EditorLock";

/** Markdown that never happens by accident: worth two signals on its own. */
const FENCE = /^(?:```|~~~)/m;
const TABLE = /^[ \t]*\|.+\|[ \t]*\n[ \t]*\|?[ \t]*:?-{1,}/m;

/** Each kind of signal with every match it finds; a kind counts once per match, at most twice. */
function signalCounts(sample: string, code: boolean): number[] {
  const count = (re: RegExp) => sample.match(re)?.length ?? 0;
  // Not `fns[key](x)` or `list[0](y)`: a link doesn't follow an identifier, `]` or `)`.
  const links = count(/(?<![\w\])])\[[^\]\n]+\]\([^)\s]+\)/g);
  // List items, but not YAML's `- key: value` (a lowercase key: `- name:`, `- uses:`).
  const items = sample
    .split("\n")
    .filter((line) => /^[ \t]*(?:[-*+]|\d+[.)])\s+\S/.test(line) && !/^[ \t]*-\s+[a-z_][\w.-]*:(?:\s|$)/.test(line)).length;
  // Bold, but not dunders (`__init__`, `__dict__`).
  const bold = [...sample.matchAll(/(\*\*|__)(?=\S)([^\n]+?\S)\1/g)].filter(
    (match) => !(match[1] === "__" && /^\w+$/.test(match[2])),
  ).length;
  return [
    // In text that reads as code, `# …` lines are comments.
    code ? 0 : count(/^#{1,6}\s+\S/gm),
    count(/^>\s+\S/gm),
    items,
    links,
    bold,
    count(/(?:^|[^`])`[^`\n]+`(?!`)/g), // inline code
    count(/^(?:-{3,}|\*{3,}|_{3,})\s*$/gm), // rule
  ];
}

/**
 * True when plain text is clearly Markdown: at least two signals, counting
 * each kind (heading, quote, list item, link, bold, inline code, rule) once
 * per occurrence, at most twice. So two headings (an outline), a two-item
 * list, or a heading and a link are Markdown; one `# line`, `- item` or link
 * alone is not. A fence or a table is enough on its own. Code-only look-alikes
 * don't count: array calls (`fns[key](x)`), YAML `- key:` items, dunders, and
 * `#` comments in text that reads as code.
 */
export function looksLikeMarkdown(text: string): boolean {
  const sample = text.trim();
  if (sample.length < 2) return false;
  if (FENCE.test(sample) || TABLE.test(sample)) return true;
  const score = signalCounts(sample, looksLikeCode(sample)).reduce((sum, n) => sum + Math.min(n, 2), 0);
  return score >= 2;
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
            // Formatted HTML (a web page, a doc) carries more than the text: let ProseMirror parse it.
            if (richHtmlPaste(data.getData("text/html"))) return false;
            const vscode = vscodeLanguage(data);
            // A word or line copied from VS Code is just text; several lines are code.
            if (vscode !== undefined && !text.trim().includes("\n")) return false;
            if (vscode !== undefined || (looksLikeCode(text) && !looksLikeMarkdown(text))) {
              return insertCodeBlock(editor, text, vscode ?? null);
            }
            if (!looksLikeMarkdown(text)) return false;
            return insertMarkdown(editor, text);
          },
        },
      }),
    ];
  },
});
