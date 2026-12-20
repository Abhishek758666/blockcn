import { Extension, type Editor, type JSONContent } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { DOMSerializer, type Node as PMNode } from "@tiptap/pm/model";
import { parseMarkdown } from "../markdown/manager";
import { appendGrammarDiff } from "./grammarDiff";

export type AskAIMode = "selection" | "block";

export interface AskAIState {
  open: boolean;
  mode: AskAIMode;
  from: number;
  to: number;
}

/**
 * Where pending AI output goes on accept: `replace` swaps out [from, to]
 * (struck through while previewing); `below` inserts after the top-level
 * block containing `to`. The preview itself always renders below that block.
 */
export type AskAIPreviewPlacement = "replace" | "below";

export interface AskAIPreview {
  placement: AskAIPreviewPlacement;
  from: number;
  to: number;
  /** When set, the preview renders a word diff against this original text. */
  diff?: string;
}

interface AskAIStorage extends AskAIState {
  previewText: string;
  previewTyping: boolean;
  previewElement: HTMLElement | null;
  /** Set by a slash item so the panel runs this action as soon as it opens. */
  queuedAction: { id: string; param?: string } | null;
}

/** EditorLock owner id the Ask AI panel locks the editor under. */
export const ASK_AI_LOCK = "ask-ai";

export const askAIPreviewKey = new PluginKey<AskAIPreview | null>("askAIPreview");

type PreviewMeta = { show: AskAIPreview } | { hide: true };

declare module "@tiptap/core" {
  interface Storage {
    askAI: AskAIStorage;
  }

  interface Commands<ReturnType> {
    askAI: {
      /** Opens the Ask AI panel anchored to a selection or the cursor block. */
      openAskAI: (options: {
        mode: AskAIMode;
        from?: number;
        to?: number;
        /** Run this action as soon as the panel opens. */
        actionId?: string;
        param?: string;
      }) => ReturnType;
      closeAskAI: () => ReturnType;
      /** Shows the in-document preview block that pending AI output types into. */
      showAskAIPreview: (preview: AskAIPreview) => ReturnType;
      hideAskAIPreview: () => ReturnType;
    };
  }
}

/** The preview's current range, remapped through every edit since it was shown. */
export function getAskAIPreview(state: EditorState): AskAIPreview | null {
  return askAIPreviewKey.getState(state) ?? null;
}

/** Position just after the top-level block containing `pos`. */
export function topLevelBlockEnd(doc: PMNode, pos: number): number {
  const $pos = doc.resolve(Math.min(pos, doc.content.size));
  return $pos.depth >= 1 ? $pos.after(1) : $pos.pos;
}

/**
 * Parses AI output (markdown) into document JSON with the editor's own
 * schema, falling back to one paragraph per line if markdown isn't available
 * or the text doesn't parse (e.g. mid-stream).
 */
export function parseAskAIOutput(editor: Editor, text: string): JSONContent {
  try {
    const parsed =
      editor.markdown?.parse(text) ?? parseMarkdown(editor.extensionManager.extensions, text, editor.schema) ?? undefined;
    if (parsed?.type === "doc") return parsed;
    if (parsed) return { type: "doc", content: [parsed] };
  } catch {
    // fall through to plain text
  }
  return {
    type: "doc",
    content: text
      .split(/\n+/)
      .filter((line) => line.trim())
      .map((line) => ({ type: "paragraph", content: [{ type: "text", text: line }] })),
  };
}

function deepestLastElement(root: ParentNode): Element | null {
  let current = root.lastChild instanceof Element ? root.lastChild : null;
  while (current?.lastElementChild) current = current.lastElementChild;
  return current;
}

function renderPreview(editor: Editor, element: HTMLElement) {
  const { previewText: text, previewTyping: typing } = editor.storage.askAI;
  element.replaceChildren();
  // Nothing arrived and nothing is coming (e.g. the request failed).
  // Don't use `hidden`: that attribute is display:none, whose rect is 0×0
  // at the origin, so the Accept/Reject bar would jump to the top-left of
  // the window. `data-empty` keeps an in-flow slot at the insertion point.
  const empty = !text && !typing;
  element.hidden = false;
  element.toggleAttribute("data-empty", empty);

  if (!text) {
    if (empty) return;
    const thinking = document.createElement("p");
    thinking.className = "ai-preview-thinking";
    thinking.textContent = "AI is writing…";
    element.append(thinking);
    return;
  }

  const diff = getAskAIPreview(editor.state)?.diff;
  if (diff) {
    appendGrammarDiff(element, diff, text);
    if (typing) {
      const caret = document.createElement("span");
      caret.className = "ai-preview-caret";
      element.lastElementChild?.append(caret);
    }
    return;
  }

  let fragment: DocumentFragment | HTMLElement;
  try {
    // Serializing through the schema (not innerHTML) means only nodes, marks
    // and attributes the editor itself allows can ever reach the page.
    const doc = editor.schema.nodeFromJSON(parseAskAIOutput(editor, text));
    fragment = DOMSerializer.fromSchema(editor.schema).serializeFragment(doc.content);
  } catch {
    fragment = document.createDocumentFragment();
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    fragment.append(paragraph);
  }

  if (typing) {
    const caret = document.createElement("span");
    caret.className = "ai-preview-caret";
    (deepestLastElement(fragment) ?? fragment).append(caret);
  }
  element.append(fragment);
}

/** Updates the text the in-document preview shows (call as output streams/types in). */
export function setAskAIPreviewContent(editor: Editor, text: string, typing: boolean) {
  const storage = editor.storage.askAI;
  storage.previewText = text;
  storage.previewTyping = typing;
  if (storage.previewElement) renderPreview(editor, storage.previewElement);
}

/**
 * Ask AI panel state + in-document preview of pending AI output.
 *
 * Panel visibility lives in editor storage so an imperative trigger (slash
 * command, toolbar button) and the reactive React panel can agree on it.
 * The preview is a ProseMirror decoration rather than real content, so
 * nothing touches the document (or collaborators' copies of it, or undo
 * history) until the user accepts.
 */
export const AskAI = Extension.create({
  name: "askAI",

  addStorage(): AskAIStorage {
    return {
      open: false,
      mode: "block",
      from: 0,
      to: 0,
      previewText: "",
      previewTyping: false,
      previewElement: null,
      queuedAction: null,
    };
  },

  addCommands() {
    return {
      openAskAI:
        (options) =>
        ({ editor, tr, dispatch }) => {
          const { from, to } = editor.state.selection;
          Object.assign(editor.storage.askAI, {
            open: true,
            mode: options.mode,
            from: options.from ?? from,
            to: options.to ?? to,
            queuedAction: options.actionId
              ? { id: options.actionId, param: options.param }
              : null,
          });
          if (dispatch) dispatch(tr.setMeta("askAI", true));
          return true;
        },
      closeAskAI:
        () =>
        ({ editor, tr, dispatch }) => {
          Object.assign(editor.storage.askAI, {
            open: false,
            mode: "block",
            from: 0,
            to: 0,
            queuedAction: null,
          });
          if (dispatch) dispatch(tr.setMeta("askAI", true));
          return true;
        },
      showAskAIPreview:
        (preview) =>
        ({ editor, tr, dispatch }) => {
          Object.assign(editor.storage.askAI, { previewText: "", previewTyping: true });
          if (dispatch) dispatch(tr.setMeta(askAIPreviewKey, { show: preview } satisfies PreviewMeta));
          return true;
        },
      hideAskAIPreview:
        () =>
        ({ editor, tr, dispatch }) => {
          Object.assign(editor.storage.askAI, {
            previewText: "",
            previewTyping: false,
            previewElement: null,
          });
          if (dispatch) dispatch(tr.setMeta(askAIPreviewKey, { hide: true } satisfies PreviewMeta));
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;

    return [
      new Plugin<AskAIPreview | null>({
        key: askAIPreviewKey,
        state: {
          init: () => null,
          apply(tr, preview) {
            const storage = editor.storage.askAI;
            if (storage?.open && tr.docChanged) {
              const max = tr.doc.content.size;
              const from = Math.max(0, Math.min(tr.mapping.map(storage.from, 1), max));
              const to = Math.max(from, Math.min(tr.mapping.map(storage.to, -1), max));
              storage.from = from;
              storage.to = to;
            }
            const meta = tr.getMeta(askAIPreviewKey) as PreviewMeta | undefined;
            if (meta) return "show" in meta ? meta.show : null;
            if (!preview || !tr.docChanged) return preview;
            const from = tr.mapping.map(preview.from, 1);
            const to = Math.max(from, tr.mapping.map(preview.to, -1));
            return { ...preview, from, to };
          },
        },
        props: {
          decorations(state) {
            const preview = getAskAIPreview(state);
            if (!preview) return null;
            const { doc } = state;
            const decorations: Decoration[] = [];

            if (preview.placement === "replace" && preview.to > preview.from) {
              const node = doc.nodeAt(preview.from);
              const isWholeEmptyBlock =
                node?.isBlock &&
                node.content.size === 0 &&
                preview.from + node.nodeSize === preview.to;
              decorations.push(
                isWholeEmptyBlock
                  ? Decoration.node(preview.from, preview.to, { class: "ai-preview-hidden" })
                  : Decoration.inline(preview.from, preview.to, { class: "ai-preview-original" }),
              );
            }

            decorations.push(
              Decoration.widget(
                topLevelBlockEnd(doc, preview.to),
                () => {
                  const element = document.createElement("div");
                  element.className = "ai-preview";
                  element.contentEditable = "false";
                  editor.storage.askAI.previewElement = element;
                  renderPreview(editor, element);
                  return element;
                },
                // A stable key keeps ProseMirror reusing this element across
                // re-renders, so streaming updates go straight to its DOM
                // instead of dispatching a transaction per frame.
                { key: "ask-ai-preview", side: 1, ignoreSelection: true, stopEvent: () => true },
              ),
            );

            return DecorationSet.create(doc, decorations);
          },
        },
      }),
    ];
  },
});
