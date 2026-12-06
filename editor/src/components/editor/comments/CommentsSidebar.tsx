"use client";

import { useId, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorContext } from "../../../components/editor/editorContext";
import { useMessages } from "../../../components/editor/messagesContext";
import { format } from "../../../editor-core/i18n/messages";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../kit";
import { CommentBody, CommentThreadView } from "./CommentThreadView";
import { threadRange } from "./commentPlugin";
import type { CommentThread } from "./commentTypes";
import { useAnchoredThreadIds, useCommentThreads, useCommentUi } from "./useComments";
import { cn } from "@/lib/utils";

/** Scrolls the thread's text into view and highlights it, without moving focus. */
export function revealThread(editor: Editor, threadId: string) {
  const range = threadRange(editor.state.doc, threadId);
  editor.commands.setActiveCommentThread(threadId, "sidebar");
  if (!range) return;
  try {
    const { node } = editor.view.domAtPos(range.from);
    const element = node instanceof Element ? node : node.parentElement;
    element?.scrollIntoView({ block: "center", behavior: "smooth" });
  } catch {
    // No layout (tests, hidden editor).
  }
}

function ThreadCard({ editor, thread, active, canComment }: { editor: Editor; thread: CommentThread; active: boolean; canComment: boolean }) {
  const messages = useMessages(editor).comments;
  const first = thread.comments[0];
  const replies = thread.comments.length - 1;
  if (active) {
    return (
      <li className="rounded-lg border border-ring/60 bg-popover p-3 shadow-sm">
        <CommentThreadView editor={editor} thread={thread} canComment={canComment} />
      </li>
    );
  }
  return (
    <li>
      <button
        type="button"
        aria-label={format(messages.threadLabel, { quote: thread.quote })}
        className="flex w-full flex-col gap-1 rounded-lg border border-border p-3 text-start hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        onClick={() => revealThread(editor, thread.id)}
      >
        <span translate="no" className="line-clamp-1 border-s-2 border-border ps-2 text-xs text-muted-foreground">
          {thread.quote}
        </span>
        {first ? (
          <span className="flex flex-col gap-0.5">
            <span translate="no" className="text-xs font-medium">
              {first.author.name}
            </span>
            <span className="line-clamp-2">
              <CommentBody body={first.body} />
            </span>
          </span>
        ) : null}
        {replies > 0 ? (
          <span className="text-xs text-muted-foreground">
            {replies === 1 ? messages.oneReply : format(messages.replies, { count: replies })}
          </span>
        ) : null}
      </button>
    </li>
  );
}

/** Suggestions register their card list here so this sidebar can show them without importing that add-on. */
function SuggestionSlot({ editor }: { editor: Editor }) {
  const cards = (editor.storage as { suggestions?: { cards?: (props?: { embedded?: boolean }) => ReactNode } }).suggestions?.cards;
  return cards?.({ embedded: true }) ?? null;
}

/**
 * Every thread anchored in the document, open or resolved, in document
 * order. Works while the editor is read-only, so viewers can read threads.
 */
export function CommentsSidebar({ editor: editorProp, className }: { editor?: Editor; className?: string }) {
  const editor = useEditorContext(editorProp);
  const catalog = useMessages(editor);
  const messages = catalog.comments;
  const ui = useCommentUi(editor);
  const threads = useCommentThreads(editor);
  const anchored = useAnchoredThreadIds(editor);
  const [show, setShow] = useState<"open" | "resolved">("open");
  const [panel, setPanel] = useState("comments");
  const headingId = useId();
  const suggestionTitle = catalog.suggestions.title;
  // The suggestions add-on is optional: without it installed, Storage has no `suggestions` key to type against.
  const hasSuggestions = Boolean((editor.storage as { suggestions?: { cards?: unknown } }).suggestions?.cards);
  const byId = new Map(threads.map((thread) => [thread.id, thread]));
  const visible = anchored
    .map((id) => byId.get(id))
    .filter((thread): thread is CommentThread => Boolean(thread && thread.status === show));
  const filters = (
    <div className="flex w-fit gap-0.5 rounded-md bg-muted p-0.5" role="group" aria-label={messages.title}>
      {(["open", "resolved"] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={show === value}
          className={cn(
            "rounded-sm px-2 py-0.5 text-xs focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            show === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
          )}
          onClick={() => setShow(value)}
        >
          {value === "open" ? messages.showOpen : messages.showResolved}
        </button>
      ))}
    </div>
  );
  const threadsList = visible.length === 0 ? (
    <p className="text-xs text-muted-foreground">{show === "open" ? messages.empty : messages.emptyResolved}</p>
  ) : (
    <ul className="flex flex-col gap-2">
      {visible.map((thread) => (
        <ThreadCard
          key={thread.id}
          editor={editor}
          thread={thread}
          // The popover already shows a thread opened from the text; the card only expands for the sidebar's own pick.
          active={thread.id === ui.activeThreadId && ui.activeSource === "sidebar"}
          canComment={ui.canComment}
        />
      ))}
    </ul>
  );

  if (!hasSuggestions) {
    return (
      <aside aria-labelledby={headingId} data-blockcn-comments-sidebar="" className={cn("flex flex-col gap-3 text-sm", className)}>
        <div className="flex items-center justify-between gap-2">
          <h2 id={headingId} className="text-sm font-semibold">
            {messages.title}
          </h2>
          {filters}
        </div>
        {threadsList}
      </aside>
    );
  }

  return (
    <aside aria-labelledby={headingId} data-blockcn-comments-sidebar="" className={cn("flex flex-col gap-3 text-sm", className)}>
      <h2 id={headingId} className="sr-only">
        {messages.title}, {suggestionTitle}
      </h2>
      <Tabs value={panel} onValueChange={setPanel} className="gap-4">
        <TabsList variant="line" className="h-9! w-full justify-start gap-1 rounded-none border-b bg-transparent p-0">
          <TabsTrigger value="comments" className="h-9 flex-none rounded-none px-2.5 after:bottom-[-1px]!">
            {messages.title}
          </TabsTrigger>
          <TabsTrigger value="suggestions" className="h-9 flex-none rounded-none px-2.5 after:bottom-[-1px]!">
            {suggestionTitle}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="comments" className="flex flex-col gap-3">
          {filters}
          {threadsList}
        </TabsContent>
        <TabsContent value="suggestions">
          <SuggestionSlot editor={editor} />
        </TabsContent>
      </Tabs>
    </aside>
  );
}
