import type { Editor } from "@tiptap/core";

/** Inserts each character the way a keystroke does, so input rules can run. */
export function typeText(editor: Editor, text: string) {
  for (const char of text) {
    const view = editor.view;
    const { from, to } = view.state.selection;
    let handled = false;
    for (const plugin of view.state.plugins) {
      const handle = plugin.props.handleTextInput;
      if (handle?.call(plugin, view, from, to, char, () => view.state.tr.insertText(char, from, to))) {
        handled = true;
        break;
      }
    }
    if (!handled) view.dispatch(view.state.tr.insertText(char, from, to));
  }
}
