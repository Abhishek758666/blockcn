import { Fragment, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { Check, Pencil, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMessages } from "../../../components/editor/messagesContext";
import { format, type Messages } from "../../../editor-core/i18n/messages";
import { mentionColor } from "../../../lib/mentionColor";
import { CommentComposer } from "./CommentComposer";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";
import { deleteComment, editComment, isOwnComment, reopenThread, replyToThread, resolveThread } from "./commentActions";
import type { CommentEntry, CommentThread } from "./commentTypes";
import { cn } from "@/lib/utils";

const MENTION_TOKEN = /@\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** Comment text with `@[Label](id)` shown as mention chips. Plain text only; nothing is parsed as HTML. */
export function CommentBody({ body }: { body: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of body.matchAll(MENTION_TOKEN)) {
    const at = match.index ?? 0;
    if (at > last) parts.push(body.slice(last, at));
    parts.push(
      <span key={at} className="mention" data-color={mentionColor(match[2])}>
        @{match[1]}
      </span>,
    );
    last = at + match[0].length;
  }
  if (last < body.length) parts.push(body.slice(last));
  return (
    <p translate="no" className="text-sm break-words whitespace-pre-wrap">
      {parts.map((part, index) => (
        <Fragment key={index}>{part}</Fragment>
      ))}
    </p>
  );
}

/** "just now", "5 min ago", "3 h ago", else the date. */
export function commentTime(timestamp: number, messages: Messages["comments"], now = Date.now()): string {
  const minutes = Math.floor((now - timestamp) / 60_000);
  if (minutes < 1) return messages.justNow;
  if (minutes < 60) return format(messages.minutesAgo, { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return format(messages.hoursAgo, { count: hours });
  return new Date(timestamp).toLocaleDateString();
}

function CommentItem({ editor, thread, comment, canComment }: { editor: Editor; thread: CommentThread; comment: CommentEntry; canComment: boolean }) {
  const messages = useMessages(editor).comments;
  const [editing, setEditing] = useState(false);
  const own = canComment && isOwnComment(editor, comment);
  return (
    <li className="flex flex-col gap-1" data-comment-id={comment.id}>
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full bg-muted-foreground"
          style={comment.author.color ? { backgroundColor: comment.author.color } : undefined}
        />
        <span translate="no" className="font-medium text-foreground">
          {comment.author.name}
        </span>
        <time dateTime={new Date(comment.createdAt).toISOString()}>{commentTime(comment.createdAt, messages)}</time>
        {comment.editedAt ? <span>({messages.edited})</span> : null}
        {own && !editing ? (
          <span className="ms-auto flex gap-0.5">
            <Button type="button" variant="ghost" size="icon-xs" aria-label={messages.edit} onClick={() => setEditing(true)}>
              <Pencil />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={messages.delete}
              onClick={() => deleteComment(editor, thread.id, comment.id)}
            >
              <Trash2 />
            </Button>
          </span>
        ) : null}
      </div>
      {editing ? (
        <CommentComposer
          editor={editor}
          label={messages.edit}
          placeholder={messages.placeholder}
          submitLabel={messages.save}
          initialBody={comment.body}
          autoFocus
          onSubmit={(body) => {
            editComment(editor, thread.id, comment.id, body);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <CommentBody body={comment.body} />
      )}
    </li>
  );
}

interface CommentThreadViewProps {
  editor: Editor;
  thread: CommentThread;
  canComment: boolean;
  /** Focus the reply box when the thread opens. */
  autoFocus?: boolean;
  className?: string;
}

function replySuggester(editor: Editor): ((thread: CommentThread, signal?: AbortSignal) => Promise<string>) | null {
  const slot = (editor.storage as { aiCommentReply?: { suggest?: (thread: CommentThread, signal?: AbortSignal) => Promise<string> } })
    .aiCommentReply;
  return slot?.suggest ?? null;
}

/** One thread: its quote, comments, Resolve or Reopen, and a reply box. */
export function CommentThreadView({ editor, thread, canComment, autoFocus, className }: CommentThreadViewProps) {
  const messages = useMessages(editor).comments;
  const resolved = thread.status === "resolved";
  const suggest = replySuggester(editor);
  const [draft, setDraft] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestFailed, setSuggestFailed] = useState(false);
  const canSuggest = Boolean(suggest) && canComment && !resolved && editor.isEditable && !isEditorLocked(editor);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  return (
    <section
      aria-label={format(messages.threadLabel, { quote: thread.quote })}
      data-comment-thread-view={thread.id}
      className={cn("flex flex-col gap-2", className)}
    >
      <div className="flex items-start gap-2">
        <blockquote translate="no" className="line-clamp-2 flex-1 border-s-2 border-border ps-2 text-xs text-muted-foreground">
          {thread.quote}
        </blockquote>
        {canComment ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 shrink-0 px-2 text-xs"
            onClick={() => (resolved ? reopenThread(editor, thread.id) : resolveThread(editor, thread.id))}
          >
            {resolved ? <RotateCcw /> : <Check />}
            {resolved ? messages.reopen : messages.resolve}
          </Button>
        ) : resolved ? (
          <span className="text-xs text-muted-foreground">{messages.resolved}</span>
        ) : null}
      </div>
      <ul className="flex flex-col gap-3">
        {thread.comments.map((comment) => (
          <CommentItem key={comment.id} editor={editor} thread={thread} comment={comment} canComment={canComment} />
        ))}
      </ul>
      {canSuggest && suggest ? (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={suggesting}
            aria-busy={suggesting || undefined}
            onClick={() => {
              setSuggestFailed(false);
              setSuggesting(true);
              pending.current?.abort();
              const controller = new AbortController();
              pending.current = controller;
              void suggest(thread, controller.signal)
                .then((text) => {
                  if (!controller.signal.aborted && text) setDraft(text);
                })
                .catch(() => {
                  if (!controller.signal.aborted) setSuggestFailed(true);
                })
                .finally(() => {
                  if (!controller.signal.aborted) setSuggesting(false);
                });
            }}
          >
            <Sparkles />
            {suggesting ? messages.suggesting : messages.suggestReply}
          </Button>
          {suggestFailed ? (
            <span role="alert" className="text-xs text-destructive">
              {messages.suggestFailed}
            </span>
          ) : null}
        </div>
      ) : null}
      {canComment && !resolved ? (
        <CommentComposer
          key={draft ?? "reply"}
          editor={editor}
          label={messages.reply}
          placeholder={messages.replyPlaceholder}
          submitLabel={messages.reply}
          initialBody={draft ?? ""}
          autoFocus={autoFocus}
          onSubmit={(body) => replyToThread(editor, thread.id, body)}
        />
      ) : null}
    </section>
  );
}
