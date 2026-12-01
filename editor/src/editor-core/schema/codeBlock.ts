import { findChildren, Mark, type Editor } from "@tiptap/core";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import type { Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { flushDomSelection } from "../view/flushSelection";
import { blockcnStorage } from "./blockcnNode";
import { lowlight } from "../../components/editor/blocks/codeLanguages";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    codeBlockLanguage: {
      setCodeBlockLanguage: (language: string | null) => ReturnType;
    };
  }
}

type HastNode = { value?: string; properties?: { className?: string[] }; children?: HastNode[] };

function parseHighlightNodes(nodes: HastNode[], className: string[] = []): { text: string; classes: string[] }[] {
  return nodes.flatMap((node) => {
    const classes = [...className, ...(node.properties?.className ?? [])];
    if (node.children) return parseHighlightNodes(node.children, classes);
    return [{ text: node.value ?? "", classes }];
  });
}

function highlightDecorations(
  doc: Transaction["doc"],
  name: string,
  lowlight: {
    highlight: (language: string, value: string) => { children?: HastNode[] };
    highlightAuto: (value: string) => { children?: HastNode[] };
    listLanguages: () => string[];
    registered?: (language: string) => boolean;
  },
  defaultLanguage: string | null,
): DecorationSet {
  const decorations: Decoration[] = [];
  for (const block of findChildren(doc, (node) => node.type.name === name)) {
    let from = block.pos + 1;
    const language = (block.node.attrs.language as string | null) || defaultLanguage;
    const known =
      Boolean(language) &&
      (lowlight.listLanguages().includes(language!) || lowlight.registered?.(language!) === true);
    const result = known ? lowlight.highlight(language!, block.node.textContent) : lowlight.highlightAuto(block.node.textContent);
    for (const node of parseHighlightNodes(result.children ?? [])) {
      const to = from + node.text.length;
      if (node.classes.length) decorations.push(Decoration.inline(from, to, { class: node.classes.join(" ") }));
      from = to;
    }
  }
  return DecorationSet.create(doc, decorations);
}

function transactionTouchesCode(tr: Transaction, name: string): boolean {
  if (tr.selection.$head.parent.type.name === name) return true;
  for (let index = 0; index < tr.steps.length; index += 1) {
    const replace = tr.steps[index] as { from?: number; to?: number; pos?: number; slice?: { content: Transaction["doc"]["content"] } };
    // Each step's positions are in the document as it was when that step ran,
    // not the final one: a later deletion can leave them past its end.
    const before = tr.docs[index] ?? tr.before;
    const size = before.content.size;
    if (typeof replace.pos === "number" && replace.pos >= 0 && replace.pos < size) {
      const node = before.nodeAt(replace.pos);
      if (node?.type.name === name) return true;
    }
    if (replace.slice) {
      let hit = false;
      replace.slice.content.descendants((node) => {
        if (node.type.name === name) {
          hit = true;
          return false;
        }
        return true;
      });
      if (hit) return true;
    }
    if (typeof replace.from === "number" && typeof replace.to === "number" && replace.from < replace.to) {
      const from = Math.max(0, Math.min(replace.from, size));
      const to = Math.max(from, Math.min(replace.to, size));
      if (from >= to) continue;
      let hit = false;
      before.nodesBetween(from, to, (node) => {
        if (node.type.name === name) {
          hit = true;
          return false;
        }
        return !hit;
      });
      if (hit) return true;
    }
  }
  return false;
}

const codeHighlightKey = new PluginKey("blockcnCodeHighlight");

/**
 * Marks in this group may sit on code text: annotations such as tracked
 * changes, never formatting. Code blocks otherwise take no marks.
 */
export const CODE_ANNOTATION_GROUP = "codeAnnotation";

/**
 * An annotation in this group as well stays on text that Replace All writes over
 * it, when it covers the whole match: a suggested insertion keeps the replaced
 * part, so rejecting the insertion removes it too. A deletion is not in it.
 */
export const ANNOTATION_KEPT_ON_REPLACE_GROUP = "annotationKeptOnReplace";

export function keptOnReplace(mark: { type: { spec: { group?: string } } }): boolean {
  return String(mark.type.spec.group ?? "").split(" ").includes(ANNOTATION_KEPT_ON_REPLACE_GROUP);
}

/** An annotation (a tracked change), not formatting: copied text should not take it over. */
export function isAnnotationMark(mark: { type: { spec: { group?: string } } }): boolean {
  return String(mark.type.spec.group ?? "").split(" ").includes(CODE_ANNOTATION_GROUP);
}

/**
 * Never applied: it keeps the group non-empty, which ProseMirror requires, so a
 * code block can allow the group in every schema, with or without an editor
 * (`getSchema`, `generateJSON`) and whether or not the suggestions add-on is in.
 */
const CodeAnnotationAnchor = Mark.create({
  name: "codeAnnotationAnchor",
  group: CODE_ANNOTATION_GROUP,
  parseHTML: () => [],
  renderHTML: () => ["span", 0],
});

export const codeBlockExtension = CodeBlockLowlight.extend({
  marks: CODE_ANNOTATION_GROUP,
  addExtensions() {
    return [...(this.parent?.() ?? []), CodeAnnotationAnchor];
  },
  addOptions() {
    return {
      ...this.parent?.(),
      nodeView: null as null | (() => unknown),
    } as ReturnType<NonNullable<typeof this.parent>>;
  },
  addNodeView() {
    const nodeView = (this.options as { nodeView?: (() => unknown) | null }).nodeView;
    return (nodeView?.() ?? null) as never;
  },
  addProseMirrorPlugins() {
    const name = this.name;
    const lowlight = this.options.lowlight;
    const defaultLanguage = this.options.defaultLanguage;
    const parent = (this.parent?.() ?? []).filter(
      (plugin) => !String((plugin as { key?: unknown }).key).startsWith("lowlight"),
    );
    const language = defaultLanguage ?? null;
    return [
      ...parent,
      new Plugin({
        key: codeHighlightKey,
        state: {
          init: (_, { doc }) => highlightDecorations(doc, name, lowlight, language),
          apply(tr, decorations) {
            if (!tr.docChanged || !transactionTouchesCode(tr, name)) return decorations.map(tr.mapping, tr.doc);
            return highlightDecorations(tr.doc, name, lowlight, language);
          },
        },
        props: {
          decorations(state) {
            return codeHighlightKey.getState(state);
          },
        },
      }),
      new Plugin({
        key: new PluginKey("codeExit"),
        props: {
          handleKeyDown: (_view, event) => {
            if (event.key !== "Escape" && event.key !== "Tab") this.storage.exitOnTab = false;
            return false;
          },
        },
      }),
    ];
  },

  addAttributes() {
    return {
      ...this.parent?.(),
      language: {
        default: this.options.defaultLanguage,
        rendered: false,
        parseHTML: (element: HTMLElement) => {
          const stored = element.getAttribute("data-language");
          if (stored) return stored;
          const prefix = this.options.languageClassPrefix || "language-";
          const classNames = [...(element.firstElementChild?.classList ?? [])];
          const language = classNames.find((name) => name.startsWith(prefix))?.slice(prefix.length);
          return language || null;
        },
      },
      filename: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-filename"),
        renderHTML: (attributes: { filename?: string | null }) =>
          attributes.filename ? { "data-filename": attributes.filename } : {},
      },
      highlightLines: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-highlight"),
        renderHTML: (attributes: { highlightLines?: string | null }) =>
          attributes.highlightLines ? { "data-highlight": attributes.highlightLines } : {},
      },
      lineNumbers: {
        default: false,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-line-numbers") === "true",
        renderHTML: (attributes: { lineNumbers?: boolean }) =>
          attributes.lineNumbers ? { "data-line-numbers": "true" } : {},
      },
      wordWrap: {
        default: false,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-word-wrap") === "true",
        renderHTML: (attributes: { wordWrap?: boolean }) =>
          attributes.wordWrap ? { "data-word-wrap": "true" } : {},
      },
    };
  },

  addStorage() {
    return {
      ...this.parent?.(),
      ...blockcnStorage({ hideTextToolbar: true }),
      exitOnTab: false,
    };
  },

  addCommands() {
    return {
      ...this.parent?.(),
      setCodeBlockLanguage:
        (language) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { language }),
    };
  },

  addKeyboardShortcuts() {
    const parent = this.parent?.() ?? {};
    return {
      ...parent,
      Escape: () => {
        if (!this.editor.isActive(this.name)) return false;
        this.storage.exitOnTab = true;
        return true;
      },
      Tab: () => {
        if (!this.editor.isActive(this.name)) return false;
        flushDomSelection(this.editor.view);
        if (this.storage.exitOnTab) {
          this.storage.exitOnTab = false;
          return false;
        }
        if (!this.editor.state.selection.empty) return indentCodeLines(this.editor, this.options.tabSize ?? 2, false);
        return parent.Tab?.({ editor: this.editor }) ?? false;
      },
      "Shift-Tab": () => {
        if (!this.editor.isActive(this.name)) return false;
        flushDomSelection(this.editor.view);
        if (this.storage.exitOnTab) {
          this.storage.exitOnTab = false;
          return false;
        }
        if (!this.editor.state.selection.empty) return indentCodeLines(this.editor, this.options.tabSize ?? 2, true);
        return parent["Shift-Tab"]?.({ editor: this.editor }) ?? false;
      },
    };
  },

}).configure({
  lowlight,
  enableTabIndentation: true,
  tabSize: 2,
});

function lineIndex(lines: string[], offset: number): number {
  let cursor = 0;
  for (let index = 0; index < lines.length; index += 1) {
    if (offset <= cursor + lines[index]!.length) return index;
    cursor += lines[index]!.length + 1;
  }
  return Math.max(0, lines.length - 1);
}

function lineShift(line: string, tabSize: number, out: boolean): number {
  if (!out) return tabSize;
  const leading = /^ */.exec(line)?.[0].length ?? 0;
  return -Math.min(leading, tabSize);
}

/** Indents every line the selection touches, from the start of the line. */
function indentCodeLines(editor: Editor, tabSize: number, out: boolean): boolean {
  const { selection } = editor.state;
  if (selection.empty || selection.$from.parent.type.name !== "codeBlock") return false;
  return editor.commands.command(({ tr, state }) => {
    const { $from, $to } = state.selection;
    const start = $from.start();
    const text = state.doc.textBetween(start, $from.end(), "\n", "\n");
    const lines = text.split("\n");
    const relFrom = $from.pos - start;
    const relTo = $to.pos - start;
    const first = lineIndex(lines, relFrom);
    const last = lineIndex(lines, Math.max(relFrom, relTo - 1));
    const lineStarts: number[] = [];
    let cursor = 0;
    for (const line of lines) {
      lineStarts.push(cursor);
      cursor += line.length + 1;
    }
    const fromInLine = relFrom - lineStarts[first]!;
    const toInLine = relTo - lineStarts[last]!;
    let from = 0;
    let to = text.length;
    cursor = 0;
    for (let index = 0; index < lines.length; index += 1) {
      if (index === first) from = cursor;
      const lineEnd = cursor + lines[index]!.length;
      if (index === last) {
        to = lineEnd;
        break;
      }
      cursor = lineEnd + 1;
    }
    const indent = " ".repeat(tabSize);
    const changed = lines.slice(first, last + 1).map((line) => {
      if (!out) return indent + line;
      const leading = /^ */.exec(line)?.[0].length ?? 0;
      return line.slice(Math.min(leading, tabSize));
    });
    const next = changed.join("\n");
    const fromPos = start + from;
    const toPos = start + to;
    if (!next) tr.delete(fromPos, toPos);
    else tr.replaceWith(fromPos, toPos, state.schema.text(next));
    const newLines = lines.map((line, index) => (index >= first && index <= last ? changed[index - first]! : line));
    const newStarts: number[] = [];
    cursor = 0;
    for (const line of newLines) {
      newStarts.push(cursor);
      cursor += line.length + 1;
    }
    const blockEnd = start + newLines.join("\n").length;
    // An endpoint inside the removed spaces stays at its line's start instead of moving up a line.
    let selFrom = start + newStarts[first]! + Math.max(0, fromInLine + lineShift(lines[first]!, tabSize, out));
    let selTo = start + newStarts[last]! + Math.max(0, toInLine + lineShift(lines[last]!, tabSize, out));
    selFrom = Math.max(start, Math.min(selFrom, blockEnd));
    selTo = Math.max(selFrom, Math.min(selTo, blockEnd));
    tr.setSelection(TextSelection.create(tr.doc, selFrom, selTo));
    return true;
  });
}

/** Same block, plus a node view (the React app passes its renderer). */
export function codeBlockWithView(nodeView: () => unknown) {
  return codeBlockExtension.configure({ nodeView } as never);
}
