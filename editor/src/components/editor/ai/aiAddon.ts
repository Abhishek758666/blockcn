import { createElement, type ReactNode } from "react";
import { AskAI as AskAIExtension } from "../../../editor-core/ai/AskAIExtension";
import { defineAddon, type BlockcnAddon } from "../../../editor-core/addon";
import { AskAI } from "./AskAI";
import { AiAutocomplete } from "./autocomplete";
import { AiCommentReply } from "./commentReply";
import { aiSlashItems } from "./aiSlashItems";
import type { AskAIAction } from "./actions";
import type { AskAITransport } from "./transport";

export interface AiOptions {
  /** POST endpoint for the default transport. Ignored when `transport` is set. */
  endpoint?: string;
  /** Wins over `endpoint`. */
  transport?: AskAITransport;
  /** Replaces the built-in action list, including its slash items. */
  actions?: readonly AskAIAction[];
  /** Sent on every request as `systemPrompt`. */
  systemPrompt?: string;
  /**
   * Ghost-text autocomplete after a pause. Off unless set. `true` uses the
   * same transport as the panel. Tab accepts, Escape dismisses.
   */
  autocomplete?: boolean | { debounceMs?: number };
}

/** Ask AI panel, slash entries, comment replies, and optional autocomplete. */
export function ai(options?: AiOptions): BlockcnAddon<ReactNode> {
  const autocomplete = options?.autocomplete;
  return defineAddon<ReactNode>({
    id: "ai",
    extensions: [
      AskAIExtension,
      AiCommentReply.configure({
        transport: options?.transport ?? null,
        endpoint: options?.endpoint ?? "/api/ai",
      }),
      ...(autocomplete
        ? [
            AiAutocomplete.configure({
              transport: options?.transport ?? null,
              endpoint: options?.endpoint ?? "/api/ai",
              ...(autocomplete !== true && typeof autocomplete.debounceMs === "number"
                ? { debounceMs: autocomplete.debounceMs }
                : {}),
            }),
          ]
        : []),
    ],
    slash: aiSlashItems(options?.actions),
    chrome: createElement(AskAI, {
      transport: options?.transport,
      endpoint: options?.transport ? undefined : options?.endpoint,
      actions: options?.actions,
      systemPrompt: options?.systemPrompt,
    }),
  });
}
