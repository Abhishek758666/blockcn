import type { Editor } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";
import { NOT_AN_EDIT_META } from "../changeMeta";
import { getMessages } from "../i18n/I18n";
import { format } from "../i18n/messages";

/** Set on a transaction whose text should be read by the editor's live region. */
export const ANNOUNCE_META = "blockcnAnnounce";

/** Puts `text` on `tr` so the live region reads it when the transaction lands. */
export function stampAnnouncement(tr: Transaction, text: string) {
  tr.setMeta(ANNOUNCE_META, text);
}

/** Reads a one-line status after an edit that has already been dispatched. */
export function announce(editor: Editor, text: string) {
  if (!text || editor.isDestroyed) return;
  editor.view.dispatch(
    editor.state.tr
      .setMeta(ANNOUNCE_META, text)
      .setMeta("addToHistory", false)
      .setMeta(NOT_AN_EDIT_META, true),
  );
}

export function announceMove(editor: Editor, direction: "up" | "down") {
  const messages = getMessages(editor).announcements;
  announce(editor, direction === "up" ? messages.movedUp : messages.movedDown);
}

export function announceDeleted(editor: Editor, count: number) {
  const messages = getMessages(editor).announcements;
  announce(editor, count > 1 ? format(messages.deletedMany, { count }) : messages.deleted);
}

export function announceTurnedInto(editor: Editor, id: string) {
  const messages = getMessages(editor);
  const slash = messages.slash.items as Record<string, { label?: string } | undefined>;
  const name = messages.turnInto.items[id] ?? slash[id]?.label ?? id;
  announce(editor, format(messages.announcements.turnedInto, { name }));
}
