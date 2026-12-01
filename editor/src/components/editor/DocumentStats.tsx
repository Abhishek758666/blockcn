"use client";

import { useEditorContext } from "../../components/editor/editorContext";
import { useMessages } from "../../components/editor/messagesContext";
import { format } from "../../editor-core/i18n/messages";
import { useDocumentStats } from "../../components/editor/useDocumentStats";
import { cn } from "@/lib/utils";

/** Optional footer: words, characters, reading time, and the selection when there is one. */
export function DocumentStats({ className }: { className?: string }) {
  const editor = useEditorContext();
  // A footer does not need to repaint on every keystroke; four times a second reads as live.
  const stats = useDocumentStats(editor, { throttleMs: 250 });
  const messages = useMessages();
  if (!stats) return null;
  return (
    <p
      data-blockcn-stats=""
      className={cn("flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted-foreground", className)}
    >
      <span>{format(messages.stats.words, { count: stats.words })}</span>
      <span>{format(messages.stats.characters, { count: stats.characters })}</span>
      <span>{format(messages.stats.readingTime, { count: stats.readingTimeMinutes })}</span>
      {stats.remaining != null ? <span>{format(messages.stats.remaining, { count: stats.remaining })}</span> : null}
      {stats.selection ? <span>{format(messages.stats.selection, { count: stats.selection.words })}</span> : null}
    </p>
  );
}
