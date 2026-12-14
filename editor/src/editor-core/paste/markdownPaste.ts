import { Extension, type Editor, type JSONContent } from "@tiptap/core";
import { Fragment, Slice, type Schema } from "@tiptap/pm/model";
import { closeHistory } from "@tiptap/pm/history";
import { loadMarkdownManager, markdownManagerFor, parseMarkdown } from "../markdown/manager";
import { Plugin, type Transaction } from "@tiptap/pm/state";
import { calloutsFromAdmonitions } from "../schema/calloutAdmonition";
import { isEditorLocked } from "../lock/EditorLock";

/** How plain-text Markdown pastes are handled. `"auto"` converts only strong matches. */
export type MarkdownPasteMode = "auto" | "prompt" | "off";

/** `"markdown"` converts on paste. `"ambiguous"` pastes as text and asks. `"plain"` stays text. */
export type MarkdownPasteClass = "markdown" | "ambiguous" | "plain";

export interface MarkdownPastePrompt {
  /** The clipboard text, so "Paste as Markdown" can parse what was inserted as text. */
  text: string;
  from: number;
  to: number;
}

interface MarkdownPasteStorage {
  prompt: MarkdownPastePrompt | null;
  timer: ReturnType<typeof setTimeout> | null;
  listeners: Set<() => void>;
}

declare module "@tiptap/core" {
  interface Storage {
    markdownPaste: MarkdownPasteStorage;
  }
}

const PROMPT_MS = 8000;

const HEADING = /^#{1,6}[ \t]+\S/;
const BLOCKQUOTE = /^>[ \t]+\S/;
const ADMONITION = /^>[ \t]+\[!(?:NOTE|TIP|INFO|IMPORTANT|SUCCESS|WARNING|CAUTION|DANGER)\]/i;
const HR = /^(?:-{3,}|\*{3,}|_{3,})[ \t]*$/;
const TASK = /^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]+\S/;
const LIST = /^[ \t]*(?:[-*+]|\d+[.)])[ \t]+\S/;
const LINK = /\[[^\]\n]+\]\([^)\s]+\)/;
const FENCE_LINE = /^[ \t]*(`{3,}|~{3,})(.*)$/;
const TABLE_DELIM = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;

const CODE_LINE = [
  /^\s*(?:import|from|def|class|return|if|elif|else|for|while|try|except|with|async|await|function|const|let|var|export|package|fn|pub|use|struct|impl|func|public|private|protected|static|void|int|echo|set|cd|then|fi|do|done|case|esac)\b/,
  /^#!/,
  /^\s*#include\b/,
  /[;{}]\s*$/,
  /\)\s*(?::|=>|\{)?\s*$/,
  /^\s*(?:\/\/|\/\*|\*\s|--\s)/,
  /\b\w+\s*=\s*[^=]/,
  // Shell, Dockerfile, and YAML/env lines. A `#` comment above these is not a heading.
  /^\s*(?:npm|pnpm|yarn|bun|pip3?|python3?|node|git|curl|wget|sudo|apt(?:-get)?|brew|make|cargo|kubectl|mkdir|chmod|chown|source)\b/,
  /^\s*(?:FROM|RUN|COPY|ADD|CMD|ENTRYPOINT|ENV|ARG|WORKDIR|EXPOSE|LABEL|VOLUME|USER|HEALTHCHECK|SHELL|STOPSIGNAL|ONBUILD)\b/,
  /^\s*[A-Za-z_][\w.-]*:(?:[ \t]+\S|\s*$)/,
];

function normalizeNewlines(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function hasClosingFence(sample: string): boolean {
  const lines = sample.split("\n");
  let open: { char: string; len: number } | null = null;
  for (const line of lines) {
    const match = FENCE_LINE.exec(line);
    if (!match) continue;
    const marker = match[1];
    const rest = match[2];
    if (!open) {
      open = { char: marker[0], len: marker.length };
      continue;
    }
    if (marker[0] === open.char && marker.length >= open.len && rest.trim() === "") return true;
  }
  return false;
}

function hasGfmTable(sample: string): boolean {
  const lines = sample.split("\n");
  for (let index = 0; index < lines.length - 1; index += 1) {
    if (!TABLE_DELIM.test(lines[index + 1])) continue;
    if (lines[index].includes("|")) return true;
  }
  return false;
}

function hasEmphasis(sample: string): boolean {
  for (const match of sample.matchAll(/(?<!\*)(\*\*|__)(?=\S)([^\n]*?\S)\1(?!\*)/g)) {
    if (match[1] === "__" && /^\w+$/.test(match[2] ?? "")) continue;
    return true;
  }
  return /(?<![\w*])\*(?!\*)(\S(?:[^*\n]*?\S)?)\*(?!\*)/.test(sample);
}

/** Distinct Markdown kinds in `sample`. A repeated kind counts once. */
function signalKinds(sample: string): Set<string> {
  const kinds = new Set<string>();
  for (const line of sample.split("\n")) {
    if (HR.test(line)) kinds.add("hr");
    else if (HEADING.test(line)) kinds.add("heading");
    else if (BLOCKQUOTE.test(line)) kinds.add("blockquote");
    else if (TASK.test(line)) kinds.add("task");
    else if (LIST.test(line)) kinds.add("list");
  }
  if (LINK.test(sample)) kinds.add("link");
  if (hasEmphasis(sample)) kinds.add("emphasis");
  return kinds;
}

function lineLooksLikeCode(line: string): boolean {
  return /^(?:\t| {2,})\S/.test(line) || CODE_LINE.some((pattern) => pattern.test(line));
}

/**
 * True when every `# heading` line is followed by shell, Python, YAML, or
 * similar, and the text has no Markdown kind other than those headings.
 */
function commentedCode(sample: string, kinds: Set<string>): boolean {
  if ([...kinds].some((kind) => kind !== "heading")) return false;
  const lines = sample.split("\n");
  let sawHeading = false;
  for (let index = 0; index < lines.length; index += 1) {
    if (!HEADING.test(lines[index])) continue;
    sawHeading = true;
    let followed = false;
    for (let next = index + 1; next < lines.length; next += 1) {
      if (HEADING.test(lines[next])) break;
      if (lines[next].trim() && lineLooksLikeCode(lines[next])) {
        followed = true;
        break;
      }
    }
    if (!followed) return false;
  }
  return sawHeading;
}

/**
 * Classifies plain text before a paste.
 *
 * `"markdown"` only for a closed fence, a GFM table (header plus `|---|`
 * row), or at least three different kinds of signal. Repeats of one kind
 * count once, so two headings or a two-item list are not enough.
 * `"plain"` when the text reads as code, including `#` comments whose
 * following lines are shell, Python, or YAML and that have no other
 * Markdown kind. A `- key: value` line is still a list item.
 * Anything else with a signal is `"ambiguous"`.
 */
export function classifyMarkdownPaste(text: string): MarkdownPasteClass {
  const sample = normalizeNewlines(text).trim();
  if (sample.length < 2) return "plain";
  if (hasClosingFence(sample) || hasGfmTable(sample) || hasAdmonition(sample)) return "markdown";
  const kinds = signalKinds(sample);
  if (kinds.size >= 3) return "markdown";
  if (looksLikeCode(sample) || commentedCode(sample, kinds)) return "plain";
  if (kinds.size > 0) return "ambiguous";
  return "plain";
}

/**
 * True when plain text is clearly Markdown (see `classifyMarkdownPaste`).
 * Kept so callers that only need the auto-convert decision stay simple.
 */
function hasAdmonition(sample: string): boolean {
  return sample.split("\n").some((line) => ADMONITION.test(line));
}

export function looksLikeMarkdown(text: string): boolean {
  return classifyMarkdownPaste(text) === "markdown";
}

/**
 * True when plain text reads as source code: most non-empty lines are
 * indented or look like code (keywords, braces, shell, Dockerfile, YAML).
 */
export function looksLikeCode(text: string): boolean {
  const lines = normalizeNewlines(text).split("\n").filter((line) => line.trim());
  if (lines.length < 2) return false;
  const codeLike = lines.filter((line) => lineLooksLikeCode(line));
  return codeLike.length / lines.length >= 0.6;
}

function storageOf(editor: Editor): MarkdownPasteStorage | null {
  return editor.storage.markdownPaste ?? null;
}

function emit(editor: Editor) {
  const storage = storageOf(editor);
  if (!storage) return;
  for (const listener of [...storage.listeners]) listener();
}

function clearPrompt(editor: Editor) {
  const storage = storageOf(editor);
  if (!storage) return;
  if (storage.timer) clearTimeout(storage.timer);
  storage.timer = null;
  if (!storage.prompt) return;
  storage.prompt = null;
  emit(editor);
}

function setPrompt(editor: Editor, prompt: MarkdownPastePrompt) {
  const storage = storageOf(editor);
  if (!storage) return;
  if (storage.timer) clearTimeout(storage.timer);
  storage.prompt = prompt;
  storage.timer = setTimeout(() => clearPrompt(editor), PROMPT_MS);
  emit(editor);
}

export function getMarkdownPastePrompt(editor: Editor): MarkdownPastePrompt | null {
  return storageOf(editor)?.prompt ?? null;
}

export function subscribeMarkdownPaste(editor: Editor, listener: () => void): () => void {
  const storage = storageOf(editor);
  if (!storage) return () => {};
  storage.listeners.add(listener);
  return () => storage.listeners.delete(listener);
}

export function dismissMarkdownPaste(editor: Editor) {
  clearPrompt(editor);
}

function nodeText(node: JSONContent): string {
  if (node.text) return node.text;
  return (node.content ?? []).map(nodeText).join("\n");
}

/**
 * A Markdown rule for a block this schema does not install is gone: keep the
 * text as a paragraph instead of inserting a node the schema will reject.
 */
function keepKnownNodes(node: JSONContent, schema: Schema): JSONContent[] {
  if (!node.type || node.type === "text") {
    if (!node.marks?.length) return [node];
    const marks = node.marks.filter((mark) => schema.marks[mark.type]);
    const next = { ...node };
    if (marks.length) next.marks = marks;
    else delete next.marks;
    return [next];
  }
  if (!schema.nodes[node.type]) {
    const text = nodeText(node);
    return [text ? { type: "paragraph", content: [{ type: "text", text }] } : { type: "paragraph" }];
  }
  if (!node.content) return [node];
  return [{ ...node, content: node.content.flatMap((child) => keepKnownNodes(child, schema)) }];
}

function applyMarkdown(editor: Editor, text: string, range?: { from: number; to: number }): boolean {
  const parsed = parseMarkdown(editor.extensionManager.extensions, normalizeNewlines(text), editor.schema);
  const json = parsed ? calloutsFromAdmonitions(parsed) : null;
  if (!json || editor.isDestroyed) return false;
  const prepared = json.type === "doc" ? (json.content ?? []).flatMap((node) => keepKnownNodes(node, editor.schema)) : json;
  const content = prepared;
  // Nothing parsed (a fence while code blocks are off) comes back as one empty paragraph, which
  // is what a whole document needs. A paste of nothing is left to the default paste, keeping the text.
  const empty = (node: JSONContent) => node.type === "paragraph" && !node.content?.length;
  if (Array.isArray(content) && content.every(empty)) return false;
  const chain = editor.chain().command(({ tr }) => {
    closeHistory(tr);
    return true;
  });
  return range ? chain.insertContentAt(range, content).run() : chain.insertContent(content).run();
}

/** Replaces the pasted plain-text range with parsed Markdown, in one transaction. */
export function convertMarkdownPaste(editor: Editor): boolean {
  const prompt = getMarkdownPastePrompt(editor);
  if (!prompt) return false;
  const { from, to, text } = prompt;
  // The plain paste is its own undo step. Close that group so one undo
  // returns to the pasted text instead of wiping it.
  if (markdownManagerFor(editor.extensionManager.extensions)) return applyMarkdown(editor, text, { from, to });
  void loadMarkdownManager().then(() => applyMarkdown(editor, text, { from, to }));
  return true;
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
  const code = normalizeNewlines(text).replace(/\n$/, "");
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
  if (markdownManagerFor(editor.extensionManager.extensions)) return applyMarkdown(editor, text);
  void loadMarkdownManager().then(() => applyMarkdown(editor, text));
  return true;
}

function plainSlice(schema: Schema, text: string): Slice {
  const lines = normalizeNewlines(text).split("\n");
  const nodes = lines.map((line) => schema.nodes.paragraph.create(null, line ? schema.text(line) : null));
  return new Slice(Fragment.from(nodes), 0, 0);
}

function insertPlain(editor: Editor, text: string): boolean {
  let range = { from: 0, to: 0 };
  const ok = editor
    .chain()
    .command(({ tr, state }) => {
      const { from, to } = state.selection;
      tr.replaceSelection(plainSlice(state.schema, text));
      range = { from: tr.mapping.map(from, -1), to: tr.mapping.map(to, 1) };
      tr.scrollIntoView();
      return true;
    })
    .run();
  if (!ok) return false;
  setPrompt(editor, { text, ...range });
  return true;
}

/** How long after Mod-Shift-V the next paste is treated as "paste as plain text". */
const PLAIN_PASTE_WINDOW_MS = 1000;

/**
 * Plain-text pastes: code (from VS Code, or text that reads as code) becomes a
 * code block. Strong Markdown converts when `mode` is `"auto"`. Weaker
 * Markdown is inserted as text and offered as "Paste as Markdown" (`"auto"`
 * and `"prompt"`). `"off"` leaves Markdown to the default paste.
 * Mod-Shift-V skips both and pastes the text as is.
 */
export const MarkdownPaste = Extension.create<{ mode: MarkdownPasteMode }, MarkdownPasteStorage>({
  name: "markdownPaste",

  addOptions() {
    return { mode: "auto" };
  },

  addStorage() {
    return { prompt: null, timer: null, listeners: new Set() };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    const mode = this.options.mode;
    let plainPasteUntil = 0;
    const onTransaction = ({ transaction }: { transaction: Transaction }) => {
      if (transaction.docChanged) clearPrompt(editor);
    };
    editor.on("transaction", onTransaction);
    return [
      new Plugin({
        view() {
          return {
            destroy() {
              editor.off("transaction", onTransaction);
              clearPrompt(editor);
            },
          };
        },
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
              Boolean((view as unknown as { input?: { shiftKey?: boolean } }).input?.shiftKey);
            plainPasteUntil = 0;
            if (plainPaste) return false;
            if (isEditorLocked(editor.state)) return false;
            if (editor.isActive("codeBlock") || editor.isActive("code")) return false;
            const data = event.clipboardData;
            if (!data) return false;
            const text = data.getData("text/plain");
            if (!text) return false;
            if (richHtmlPaste(data.getData("text/html"))) return false;
            const vscode = vscodeLanguage(data);
            if (vscode !== undefined && !text.trim().includes("\n")) return false;
            const kind = classifyMarkdownPaste(text);
            if (vscode !== undefined || (looksLikeCode(text) && kind !== "markdown")) {
              return insertCodeBlock(editor, text, vscode ?? null);
            }
            if (mode === "off" || kind === "plain") return false;
            if (kind === "markdown" && mode === "auto") return insertMarkdown(editor, text);
            return insertPlain(editor, text);
          },
        },
      }),
    ];
  },
});
