import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import TaskItem from "@tiptap/extension-task-item";
import { getMessages } from "../i18n/I18n";
import { format } from "../i18n/messages";

/**
 * Task item whose checkbox name comes from the editor's messages. Tiptap's
 * default is a fixed English string. The label is applied inside the node
 * view, which already owns the checkbox.
 */
export function createTaskItem(nested: boolean) {
  let editor: Editor | null = null;
  return TaskItem.extend({
    onCreate() {
      editor = this.editor;
    },
    onDestroy() {
      editor = null;
    },
  }).configure({
    nested,
    a11y: {
      checkboxLabel(node: PMNode, checked: boolean) {
        const messages = getMessages(editor).task;
        const text = node.textContent.replace(/\s+/g, " ").trim() || messages.empty;
        const state = checked ? messages.done : messages.notDone;
        return format(messages.checkbox, { state, text });
      },
    },
  });
}
