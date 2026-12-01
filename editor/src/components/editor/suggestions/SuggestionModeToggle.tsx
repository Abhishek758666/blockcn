"use client";

import { useEditorState } from "@tiptap/react";
import { useEditorContext } from "../../../components/editor/editorContext";
import { useMessages } from "../../../components/editor/messagesContext";
import { suggestionMode, suggestionsOf } from "./suggestionExtension";
import type { SuggestionMode } from "./suggestionTypes";
import { cn } from "@/lib/utils";

const MODES: SuggestionMode[] = ["editing", "suggesting", "viewing"];

/** Editing, suggesting, or viewing. Hidden when the add-on is not installed. */
export function SuggestionModeToggle({ className }: { className?: string }) {
  const editor = useEditorContext();
  const messages = useMessages(editor).suggestions;
  const mode = useEditorState({ editor, selector: ({ editor: current }) => suggestionMode(current) });
  if (!suggestionsOf(editor)) return null;
  return (
    <div role="group" aria-label={messages.modeLabel} className={cn("flex gap-0.5 rounded-md bg-muted p-0.5", className)}>
      {MODES.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={mode === value}
          className={cn(
            "rounded-sm px-2 py-0.5 text-xs focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            mode === value ? "bg-background shadow-sm" : "text-muted-foreground",
          )}
          onClick={() => editor.commands.setSuggestionMode(value)}
        >
          {messages[value]}
        </button>
      ))}
    </div>
  );
}
