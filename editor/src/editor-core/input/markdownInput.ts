import { Extension } from "@tiptap/core";
import type { EditorView } from "@tiptap/pm/view";
import { closeHistory } from "@tiptap/pm/history";
import { Plugin, PluginKey } from "@tiptap/pm/state";

const markdownInputKey = new PluginKey("markdownInputUndo");

/**
 * Patterns that already have an input rule, plus `$…$` and `$$ `.
 * Matching only decides whether this plugin inserts the trigger character
 * before the rule runs, so one undo can put that text back.
 */
const TRIGGERS = [
  /^#{1,6} $/,
  /^\s*[-+*] $/,
  /^\d+\. $/,
  /^\s*> $/,
  /^\s*\[[ x]?\] $/,
  /^(?:---|—-|___\s|\*\*\*\s)$/,
  /^```([a-z]+)?[\s\n]$/,
  /^~~~([a-z]+)?[\s\n]$/,
  /^\$\$ $/,
  /^\$\$\$([^$]+)\$\$\$$/,
  /(?<!\$)\$\$([^$\n]+?)\$\$$/,
  /(?<!\$)\$([^$\n]+?)\$$/,
];

function beforeCursor(view: EditorView, from: number, text: string) {
  const $from = view.state.doc.resolve(from);
  const start = Math.max(0, $from.parentOffset - 500);
  return $from.parent.textBetween(start, $from.parentOffset, undefined, "\ufffc") + text;
}

/**
 * Input rules consume the triggering character, and history then groups that
 * with the conversion, so one undo erased the shortcut. Insert the character
 * first and close history on the conversion, so undo stops at the typed text.
 */
export const MarkdownInputUndo = Extension.create({
  name: "markdownInputUndo",
  priority: 1000,
  addProseMirrorPlugins() {
    const plugin = new Plugin({
      key: markdownInputKey,
      props: {
        handleTextInput(view, from, to, text) {
          if (!TRIGGERS.some((rule) => rule.test(beforeCursor(view, from, text)))) return false;
          const dispatch = view.dispatch.bind(view);
          dispatch(view.state.tr.insertText(text, from, to));
          view.dispatch = (tr) => dispatch(closeHistory(tr));
          try {
            const cursor = view.state.selection.from;
            for (const candidate of view.state.plugins) {
              if (candidate === plugin) continue;
              const handle = candidate.props.handleTextInput;
              if (handle?.call(candidate, view, cursor, cursor, "", () => view.state.tr)) return true;
            }
          } finally {
            view.dispatch = dispatch;
          }
          return true;
        },
      },
    });
    return [plugin];
  },
});
