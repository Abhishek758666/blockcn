import { Extension, type Editor } from "@tiptap/core";
import { defaultMessages, mergeMessages, type Messages, type PartialMessages } from "@/editor-core/i18n/messages";

export interface I18nOptions {
  /** Partial messages merged over the English defaults. `<Editor.Root messages>` sets them too. */
  messages?: PartialMessages;
}

export interface I18nStorage {
  messages: Messages;
}

const REFRESH_META = "blockcnI18nRefresh";

/**
 * Holds the editor's messages so code outside React (placeholders, slash and
 * suggestion popups, upload notices) can read them with `getMessages(editor)`.
 */
export const I18n = Extension.create<I18nOptions, I18nStorage>({
  name: "i18n",

  addOptions() {
    return { messages: undefined };
  },

  addStorage() {
    return { messages: mergeMessages(this.options.messages) };
  },
});

/** The editor's messages, or the English defaults. */
export function getMessages(editor?: Editor | null): Messages {
  const storage = (editor?.storage as unknown as { i18n?: I18nStorage } | undefined)?.i18n;
  return storage?.messages ?? defaultMessages;
}

/** Replaces the editor's messages and redraws decorations (placeholders) that use them. */
export function setEditorMessages(editor: Editor, messages: Messages) {
  const storage = (editor.storage as unknown as { i18n?: I18nStorage }).i18n;
  if (!storage || storage.messages === messages) return;
  storage.messages = messages;
  if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(REFRESH_META, true).setMeta("addToHistory", false));
}
