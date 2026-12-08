"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { useEditorState } from "@tiptap/react";
import { useEditorContext } from "../../components/editor/editorContext";
import { findPluginKey } from "../../editor-core/find/findExtension";
import { useMessages } from "../../components/editor/messagesContext";
import { format } from "../../editor-core/i18n/messages";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { cn } from "@/lib/utils";

const INPUT_DELAY_MS = 200;

const fieldClass =
  "min-w-0 flex-1 rounded-sm border border-border bg-background px-2 py-0.5 text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

const buttonClass =
  "rounded-sm px-2 py-0.5 text-xs focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50";

/**
 * Find and replace. `Editor.Frame` mounts this. It renders nothing until
 * Mod-F, Mod-Alt-F, or Mod-H opens it, including while the editor is read-only
 * (replace stays hidden then).
 */
export function FindReplacePanel() {
  const editor = useEditorContext();
  const messages = useMessages(editor).find;
  const find = useEditorState({ editor, selector: ({ editor: current }) => findPluginKey.getState(current.state) ?? null });
  const canReplace = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable && !isEditorLocked(current),
  });
  const queryId = useId();
  const replaceId = useId();
  const [draft, setDraft] = useState("");
  const [replaceDraft, setReplaceDraft] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the field follows the query set from outside (Ctrl+F, the API)
    setDraft(find?.query ?? "");
  }, [find?.query, find?.focus]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the field follows the replacement set from outside
    setReplaceDraft(find?.replacement ?? "");
  }, [find?.replacement, find?.focus]);

  useEffect(() => {
    if (!find?.open || draft === find.query) return;
    const timer = window.setTimeout(() => editor.commands.setFindQuery(draft), INPUT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [draft, editor, find?.open, find?.query]);

  useEffect(() => {
    if (!find?.open || replaceDraft === find.replacement) return;
    const timer = window.setTimeout(() => editor.commands.setFindReplacement(replaceDraft), INPUT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [editor, find?.open, find?.replacement, replaceDraft]);

  useEffect(() => {
    if (!find?.open) return;
    const field = document.getElementById(queryId);
    if (field instanceof HTMLInputElement) {
      field.focus();
      field.select();
    }
  }, [find?.focus, find?.open, queryId]);

  if (!find?.open) return null;

  const status = find.error
    ? ""
    : !find.query
      ? ""
      : find.matches.length === 0
        ? messages.noMatches
        : format(find.capped ? messages.countMore : messages.count, {
            current: find.index + 1,
            count: find.matches.length,
          });

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      editor.commands.closeFind();
      editor.view.focus();
      return;
    }
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (draft !== find.query) {
      editor.commands.setFindQuery(draft);
      return;
    }
    if (event.shiftKey) {
      editor.commands.findPrevious();
      return;
    }
    if (event.currentTarget.id === replaceId && canReplace) {
      if (replaceDraft !== find.replacement) editor.commands.setFindReplacement(replaceDraft);
      editor.commands.replaceCurrent();
      return;
    }
    editor.commands.findNext();
  };

  return (
    <div
      role="search"
      aria-label={messages.title}
      data-blockcn-find=""
      className="absolute end-2 top-2 z-30 flex w-72 max-w-[calc(100%-1rem)] flex-col gap-1 rounded-md border border-border bg-popover p-2 text-sm text-popover-foreground shadow-md"
    >
      <div className="flex items-center gap-1">
        <label className="sr-only" htmlFor={queryId}>{messages.find}</label>
        <input id={queryId} className={fieldClass} value={draft} autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(event) => setDraft(event.target.value)} onKeyDown={onKeyDown} />
        <span className="shrink-0 text-xs text-muted-foreground" aria-live="polite">{status}</span>
        <button type="button" className={buttonClass} aria-label={messages.previous} onClick={() => editor.commands.findPrevious()}>↑</button>
        <button type="button" className={buttonClass} aria-label={messages.next} onClick={() => editor.commands.findNext()}>↓</button>
        <button type="button" className={buttonClass} aria-label={messages.close} onClick={() => { editor.commands.closeFind(); editor.view.focus(); }}>×</button>
      </div>
      <div className="flex gap-1" role="group" aria-label={messages.title}>
        <Option pressed={find.caseSensitive} label={messages.matchCase} onClick={() => editor.commands.setFindOptions({ caseSensitive: !find.caseSensitive })} />
        <Option pressed={find.wholeWord} label={messages.wholeWord} onClick={() => editor.commands.setFindOptions({ wholeWord: !find.wholeWord })} />
        <Option pressed={find.regex} label={messages.regex} onClick={() => editor.commands.setFindOptions({ regex: !find.regex })} />
      </div>
      {find.error ? <p role="alert" className="text-xs text-destructive">{messages.invalid}</p> : null}
      {find.showReplace && canReplace ? (
        <div className="flex items-center gap-1">
          <label className="sr-only" htmlFor={replaceId}>{messages.replace}</label>
          <input id={replaceId} className={fieldClass} value={replaceDraft} autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(event) => setReplaceDraft(event.target.value)} onKeyDown={onKeyDown} />
          <button type="button" className={buttonClass} disabled={!find.matches.length || Boolean(find.error)} onClick={() => { editor.commands.setFindReplacement(replaceDraft); editor.commands.replaceCurrent(); }}>{messages.replace}</button>
          <button type="button" className={buttonClass} disabled={!find.matches.length || Boolean(find.error)} onClick={() => { editor.commands.setFindReplacement(replaceDraft); editor.commands.replaceAll(); }}>{messages.replaceAll}</button>
        </div>
      ) : null}
    </div>
  );
}

function Option({ pressed, label, onClick }: { pressed: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(buttonClass, pressed ? "bg-background shadow-sm" : "text-muted-foreground")}
      onClick={onClick}
    >
      {label}
    </button>
  );
}
