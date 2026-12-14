"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Editor } from "@tiptap/core";
import { useMessages } from "../../../components/editor/messagesContext";
import { mentionColor } from "../../../lib/mentionColor";
import { commentsOf, type CommentMentionItem, type FetchCommentMentions } from "./commentExtension";
import { cn } from "@/lib/utils";
import { Button, Textarea } from "../kit";

const MENTION_TOKEN = /@\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** `@` suggestions for comments: the add-on's own, else the mentions add-on's, else none. */
export function commentMentionSource(editor: Editor): FetchCommentMentions | null {
  const option = commentsOf(editor)?.options.mentions;
  if (option === false) return null;
  if (option) return option;
  const mention = editor.extensionManager.extensions.find((extension) => extension.name === "mention");
  const items = (mention?.options as { suggestion?: { items?: (props: { query: string; editor: Editor }) => unknown } } | undefined)
    ?.suggestion?.items;
  if (!items) return null;
  return async (query) => {
    const result = await items({ query, editor });
    return Array.isArray(result) ? (result as CommentMentionItem[]) : [];
  };
}

/** Stored body (`@[Ada](ada)`) to the text shown while editing (`@Ada`), plus the picked people. */
export function bodyToDraft(body: string): { text: string; picked: Map<string, string> } {
  const picked = new Map<string, string>();
  const text = body.replace(MENTION_TOKEN, (_match, label: string, id: string) => {
    picked.set(label, id);
    return `@${label}`;
  });
  return { text, picked };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Draft text back to a stored body: each picked `@Label` becomes `@[Label](id)`. */
export function draftToBody(text: string, picked: ReadonlyMap<string, string>): string {
  let body = text;
  const labels = [...picked.keys()].sort((a, b) => b.length - a.length);
  for (const label of labels) {
    const pattern = new RegExp(`(^|[^\\w[])@${escapeRegExp(label)}(?![\\w])`, "gu");
    body = body.replace(pattern, (_match, before: string) => `${before}@[${label}](${picked.get(label)})`);
  }
  return body;
}

/** The `@query` that ends at the caret, or null. */
export function mentionQueryAt(text: string, caret: number): { start: number; query: string } | null {
  const match = /(^|\s)@([^\s@]{0,30})$/u.exec(text.slice(0, caret));
  if (!match) return null;
  return { start: caret - match[2].length - 1, query: match[2] };
}

interface CommentComposerProps {
  editor: Editor;
  label: string;
  placeholder: string;
  submitLabel: string;
  initialBody?: string;
  autoFocus?: boolean;
  onSubmit: (body: string) => void;
  onCancel?: () => void;
  className?: string;
}

export function CommentComposer({
  editor,
  label,
  placeholder,
  submitLabel,
  initialBody = "",
  autoFocus,
  onSubmit,
  onCancel,
  className,
}: CommentComposerProps) {
  const messages = useMessages(editor).comments;
  const [initial] = useState(() => bodyToDraft(initialBody));
  const [text, setText] = useState(initial.text);
  const picked = useRef(new Map(initial.picked));
  const [query, setQuery] = useState<{ start: number; query: string } | null>(null);
  const [items, setItems] = useState<CommentMentionItem[]>([]);
  const [index, setIndex] = useState(0);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const listId = useId();
  const source = commentMentionSource(editor);

  useEffect(() => {
    if (autoFocus) textarea.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (!query || !source) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no query, no mention suggestions
      setItems([]);
      return;
    }
    let live = true;
    void Promise.resolve(source(query.query))
      .then((found) => {
        if (!live) return;
        setItems(found.slice(0, 6));
        setIndex(0);
      })
      .catch(() => {
        if (!live) return;
        setItems([]);
      });
    return () => {
      live = false;
    };
    // `source` is rebuilt each render; the query is what changes the list.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [query?.start, query?.query]);

  const readQuery = (element: HTMLTextAreaElement) => {
    setQuery(source ? mentionQueryAt(element.value, element.selectionStart ?? element.value.length) : null);
  };

  const pick = (item: CommentMentionItem) => {
    const element = textarea.current;
    if (!element || !query) return;
    const caret = element.selectionStart ?? text.length;
    const next = `${text.slice(0, query.start)}@${item.label} ${text.slice(caret)}`;
    picked.current.set(item.label, item.id);
    setText(next);
    setQuery(null);
    const at = query.start + item.label.length + 2;
    requestAnimationFrame(() => element.setSelectionRange(at, at));
  };

  const submit = () => {
    const body = draftToBody(text, picked.current).trim();
    if (!body) return;
    onSubmit(body);
    setText("");
    picked.current.clear();
    setQuery(null);
  };

  const listOpen = query !== null && items.length > 0;

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (listOpen) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setIndex((current) => (current + step + items.length) % items.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        pick(items[index]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setQuery(null);
        return;
      }
    }
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form
      className={cn("flex flex-col gap-2", className)}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="relative">
        <Textarea
          ref={textarea}
          value={text}
          rows={2}
          aria-label={label}
          placeholder={placeholder}
          role={source ? "combobox" : undefined}
          aria-autocomplete={source ? "list" : undefined}
          aria-expanded={source ? listOpen : undefined}
          aria-controls={listOpen ? listId : undefined}
          aria-activedescendant={listOpen ? `${listId}-${index}` : undefined}
          className="min-h-14 resize-none text-sm"
          onChange={(event) => {
            setText(event.target.value);
            readQuery(event.target);
          }}
          onSelect={(event) => readQuery(event.currentTarget)}
          onKeyDown={onKeyDown}
        />
        {listOpen ? (
          <ul
            id={listId}
            role="listbox"
            aria-label={messages.mentionList}
            className="absolute inset-x-0 top-full z-10 mt-1 max-h-48 overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-md"
          >
            {items.map((item, itemIndex) => (
              <li
                key={item.id}
                id={`${listId}-${itemIndex}`}
                role="option"
                aria-selected={itemIndex === index}
                translate="no"
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1 text-sm",
                  itemIndex === index && "bg-accent text-accent-foreground",
                )}
                onMouseDown={(event) => {
                  event.preventDefault();
                  pick(item);
                }}
              >
                <span className="mention" data-color={mentionColor(item.id)}>
                  @{item.label}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="flex justify-end gap-1">
        {onCancel ? (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            {messages.cancel}
          </Button>
        ) : null}
        <Button type="submit" size="sm" disabled={!text.trim()}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
