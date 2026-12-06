"use client";

import type { Editor } from "@tiptap/core";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { useEditorState } from "@tiptap/react";
import { useId } from "react";
import { useEditorContext } from "../../../components/editor/editorContext";
import { useMessages } from "../../../components/editor/messagesContext";
import { format } from "../../../editor-core/i18n/messages";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";
import { suggestionItems, type SuggestionItem } from "./suggestionModel";
import { registerSuggestionCards } from "./suggestionUi";
import { cn } from "@/lib/utils";

function reveal(editor: Editor, item: SuggestionItem) {
  const node = editor.state.doc.nodeAt(item.from);
  const selection = node && !node.isText && item.kind !== "insert" && item.kind !== "delete" && item.kind !== "replace"
    ? NodeSelection.create(editor.state.doc, item.from)
    : TextSelection.create(editor.state.doc, Math.min(item.from + 1, editor.state.doc.content.size));
  editor.view.dispatch(editor.state.tr.setSelection(selection).scrollIntoView());
}

function Card({ editor, item, canDecide }: { editor: Editor; item: SuggestionItem; canDecide: boolean }) {
  const messages = useMessages(editor).suggestions;
  const action = item.kind === "delete" || item.kind === "blockDelete"
    ? messages.deleted
    : item.kind === "turn"
      ? format(messages.turned, { type: item.fromType ?? "" })
      : item.kind === "replace"
        ? messages.replaced
        : messages.added;
  return (
    <li className="rounded-lg border border-border p-3">
      <button
        type="button"
        className="flex w-full flex-col gap-1 text-start focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        onClick={() => reveal(editor, item)}
      >
        <span className="text-xs font-medium" translate="no">{item.authorName}</span>
        <span className="text-xs text-muted-foreground">{format(messages.byAuthor, { action, name: item.authorName })}</span>
        {item.text ? (
          <span translate="no" className="line-clamp-2 border-s-2 ps-2 text-xs" style={{ borderColor: item.color }}>
            {item.text}
          </span>
        ) : null}
      </button>
      <div className="mt-2 flex gap-1">
        <button
          type="button"
          disabled={!canDecide}
          className="rounded-sm px-2 py-0.5 text-xs focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
          onClick={() => editor.commands.acceptSuggestion(item.id)}
        >
          {messages.accept}
        </button>
        <button
          type="button"
          disabled={!canDecide}
          className="rounded-sm px-2 py-0.5 text-xs focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
          onClick={() => editor.commands.rejectSuggestion(item.id)}
        >
          {messages.reject}
        </button>
      </div>
    </li>
  );
}

/** Suggestion cards. On the comments sidebar's Suggestions tab when both add-ons are installed. */
export function SuggestionCards({ className, embedded = false }: { className?: string; embedded?: boolean }) {
  const editor = useEditorContext();
  const messages = useMessages(editor).suggestions;
  const headingId = useId();
  const items = useEditorState({ editor, selector: ({ editor: current }) => suggestionItems(current.state.doc) });
  const canDecide = editor.isEditable && !isEditorLocked(editor);
  if (!(editor.storage as { suggestions?: { options?: unknown } }).suggestions?.options) return null;
  const bulk = items.length > 1 && canDecide ? (
    <div className="flex gap-1">
      <button type="button" className="rounded-sm px-2 py-0.5 text-xs focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" onClick={() => editor.commands.acceptAllSuggestions()}>
        {messages.acceptAll}
      </button>
      <button type="button" className="rounded-sm px-2 py-0.5 text-xs focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" onClick={() => editor.commands.rejectAllSuggestions()}>
        {messages.rejectAll}
      </button>
    </div>
  ) : null;
  return (
    <section aria-labelledby={embedded ? undefined : headingId} data-blockcn-suggestions="" className={cn("flex flex-col gap-2 text-sm", className)}>
      {embedded ? (
        bulk ? <div className="flex justify-end">{bulk}</div> : null
      ) : (
        <div className="flex items-center justify-between gap-2">
          <h3 id={headingId} className="text-sm font-semibold">{messages.title}</h3>
          {bulk}
        </div>
      )}
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">{messages.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label={messages.title}>
          {items.map((item) => <Card key={item.id} editor={editor} item={item} canDecide={canDecide} />)}
        </ul>
      )}
    </section>
  );
}

registerSuggestionCards(SuggestionCards);
