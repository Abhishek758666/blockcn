import { Extension, type Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { getMessages } from "../../../editor-core/i18n/I18n";
import { plainTextTransport, type AskAITransport } from "./transport";
import { writingAllowed } from "./writingAllowed";

export const AUTOCOMPLETE_DEBOUNCE_MS = 600;
const MAX_SUGGESTION = 240;

interface Suggestion {
  text: string;
  at: number;
}

export const aiAutocompleteKey = new PluginKey<Suggestion | null>("aiAutocomplete");

export interface AiAutocompleteOptions {
  debounceMs: number;
  transport: AskAITransport | null;
  endpoint: string;
}

/** The current textblock up to the caret, or null when there is nothing to complete. */
export function autocompletePrefix(doc: PMNode, pos: number): string | null {
  const $pos = doc.resolve(Math.max(0, Math.min(pos, doc.content.size)));
  if (!$pos.parent.isTextblock) return null;
  const text = $pos.parent.textBetween(0, $pos.parentOffset, undefined, "\ufffc");
  return text.trim() ? text : null;
}

/** One line, capped, with any repeat of the prefix removed. */
export function cleanSuggestion(prefix: string, value: string): string {
  let suggestion = (value.split("\n")[0] ?? "").slice(0, MAX_SUGGESTION);
  if (prefix && suggestion.startsWith(prefix)) suggestion = suggestion.slice(prefix.length);
  return suggestion;
}

function ghost(editor: Editor, text: string): HTMLElement {
  const wrap = document.createElement("span");
  const visible = document.createElement("span");
  visible.className = "ai-ghost";
  visible.setAttribute("aria-hidden", "true");
  visible.textContent = text;
  const hint = document.createElement("span");
  hint.className = "ai-ghost-hint";
  hint.textContent = getMessages(editor).ai.autocompleteHint;
  wrap.append(visible, hint);
  return wrap;
}

/**
 * Ghost text after a pause. Off unless `ai({ autocomplete: true })` adds this
 * extension. Tab inserts it, Escape dismisses it, and typing aborts the request.
 */
export const AiAutocomplete = Extension.create<AiAutocompleteOptions>({
  name: "aiAutocomplete",

  addOptions() {
    return { debounceMs: AUTOCOMPLETE_DEBOUNCE_MS, transport: null, endpoint: "/api/ai" };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    const options = this.options;
    const send = () => options.transport ?? plainTextTransport(options.endpoint);

    // ProseMirror recreates plugin views when a lazy plugin (e.g. the drag
    // handle) registers. Keep the debounce and request with this plugin.
    let mounted = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | null = null;
    const stop = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      controller?.abort();
      controller = null;
    };

    return [
      new Plugin<Suggestion | null>({
        key: aiAutocompleteKey,
        state: {
          init: () => null,
          apply(tr, value) {
            const meta = tr.getMeta(aiAutocompleteKey) as Suggestion | { clear: true } | undefined;
            if (meta && "clear" in meta) return null;
            if (meta && "text" in meta) return meta;
            if (tr.docChanged || tr.selectionSet) return null;
            return value;
          },
        },
        props: {
          decorations(state) {
            const suggestion = aiAutocompleteKey.getState(state);
            if (!suggestion?.text || state.selection.from !== suggestion.at) return null;
            return DecorationSet.create(state.doc, [
              Decoration.widget(suggestion.at, () => ghost(editor, suggestion.text), {
                side: 1,
                ignoreSelection: true,
                stopEvent: () => true,
                key: "ai-autocomplete",
              }),
            ]);
          },
          handleKeyDown(view, event) {
            const suggestion = aiAutocompleteKey.getState(view.state);
            if (!suggestion?.text || view.state.selection.from !== suggestion.at) return false;
            if (event.key === "Escape") {
              event.preventDefault();
              view.dispatch(view.state.tr.setMeta(aiAutocompleteKey, { clear: true }));
              return true;
            }
            if (event.key === "Tab" && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey) {
              event.preventDefault();
              view.dispatch(view.state.tr.insertText(suggestion.text).setMeta(aiAutocompleteKey, { clear: true }));
              return true;
            }
            return false;
          },
        },
        view() {
          mounted = true;
          const request = (view: EditorView) => {
            if (!writingAllowed(editor) || !view.state.selection.empty) return;
            const prefix = autocompletePrefix(view.state.doc, view.state.selection.from);
            if (!prefix) return;
            const at = view.state.selection.from;
            controller?.abort();
            const current = new AbortController();
            controller = current;
            void (async () => {
              let text = "";
              try {
                for await (const chunk of send()(
                  { action: "autocomplete", text: prefix },
                  { signal: current.signal },
                )) {
                  text += chunk;
                }
              } catch {
                return;
              }
              if (current.signal.aborted || view.isDestroyed) return;
              if (!writingAllowed(editor) || view.state.selection.from !== at) return;
              const suggestion = cleanSuggestion(prefix, text);
              if (!suggestion) return;
              view.dispatch(view.state.tr.setMeta(aiAutocompleteKey, { text: suggestion, at }));
            })();
          };
          return {
            update(view, prev) {
              if (view.state.doc.eq(prev.doc) && view.state.selection.eq(prev.selection)) return;
              stop();
              if (!writingAllowed(editor) || !view.state.selection.empty) return;
              timer = setTimeout(() => request(view), options.debounceMs);
            },
            destroy() {
              mounted = false;
              // A reconfiguration mounts the replacement synchronously.
              queueMicrotask(() => {
                if (!mounted) stop();
              });
            },
          };
        },
      }),
    ];
  },
});
