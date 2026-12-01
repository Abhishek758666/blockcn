"use client";

import { createContext, useContext } from "react";
import type { Editor } from "@tiptap/core";
import { getMessages } from "../../editor-core/i18n/I18n";
import type { Messages } from "../../editor-core/i18n/messages";

export const MessagesContext = createContext<Messages | null>(null);

/**
 * The messages from the surrounding `Editor.Root`. Outside it (e.g. popups
 * rendered with ReactRenderer), pass the editor to read its messages instead.
 */
export function useMessages(editor?: Editor | null): Messages {
  const context = useContext(MessagesContext);
  return context ?? getMessages(editor);
}
