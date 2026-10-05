import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { computePosition, flip, offset, shift } from "@floating-ui/dom";
import {
  ArrowDownToLine,
  Loader2,
  Replace,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AskAIState } from "@/editor-core/ai/AskAIExtension";
import {
  ASK_AI_GENERATE_GROUP,
  ASK_AI_SELECTION_GROUPS,
  type AskAIAction,
  type AskAIActionId,
} from "@/components/editor/ai/actions";
import { useAskAI, type AskAIRequest } from "@/components/editor/ai/useAskAI";

export interface AskAIPanelProps {
  editor: Editor;
  /** POST endpoint that streams the completion back as plain text. Defaults to "/api/ai" — point this at your own backend. */
  endpoint?: string;
}

/**
 * Floating "Ask AI" panel, opened via `editor.commands.openAskAI(...)` from
 * either the slash menu ("/ai", no selection) or the formatting toolbar (a
 * text selection). Positioned with floating-ui the same way SlashCommand
 * positions its own popup, since neither is anchored to a rendered trigger
 * element Radix's Popover could hook into.
 */
export function AskAIPanel({ editor, endpoint }: AskAIPanelProps) {
  const aiState = useEditorState({
    editor,
    selector: ({ editor }) => editor.storage.askAI as AskAIState,
  });

  const { status, output, error, run, stop, reset } = useAskAI({ endpoint });
  const [prompt, setPrompt] = useState("");
  const [positioned, setPositioned] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastRequestRef = useRef<AskAIRequest | null>(null);

  const open = aiState?.open ?? false;
  const mode = aiState?.mode ?? "block";
  const from = aiState?.from ?? 0;
  const to = aiState?.to ?? 0;

  const selectedText = useMemo(() => {
    if (!open || mode !== "selection") return "";
    return editor.state.doc.textBetween(from, to, " ");
  }, [open, mode, from, to, editor]);

  const close = useMemo(
    () => () => {
      // Cancel rather than leaving an in-flight request running unseen in
      // the background until the panel happens to reopen.
      stop();
      editor.commands.closeAskAI();
    },
    [editor, stop],
  );

  useEffect(() => {
    if (!open) return;
    setPrompt("");
    setPositioned(false);
    reset();
    // Only when the panel transitions open — not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      // Don't drop an in-flight generation from an incidental outside
      // click — Escape or the panel's own buttons remain available to
      // dismiss it deliberately while it's streaming.
      if (status === "streaming") return;
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        close();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [open, close, status]);

  useEffect(() => {
    if (!open || !panelRef.current) return;
    const virtualElement = {
      getBoundingClientRect: () => {
        const start = editor.view.coordsAtPos(from);
        const end = editor.view.coordsAtPos(mode === "selection" ? to : from);
        const left = Math.min(start.left, end.left);
        const right = Math.max(start.right, end.right);
        return {
          x: left,
          y: start.top,
          top: start.top,
          left,
          right,
          bottom: end.bottom,
          width: right - left,
          height: end.bottom - start.top,
        };
      },
    };
    computePosition(virtualElement, panelRef.current, {
      placement: "bottom-start",
      middleware: [offset(8), flip(), shift({ padding: 8 })],
    }).then(({ x, y }) => {
      if (!panelRef.current) return;
      Object.assign(panelRef.current.style, { left: `${x}px`, top: `${y}px` });
      // Only mount the action list / result content once positioned. cmdk's
      // Command root scrolls its selected item into view in a mount-time
      // layout effect, which — being a child effect — always fires before
      // this (a parent effect) does; mounting it before this resolves would
      // scroll to wherever the panel's unpositioned (0, 0) fallback was.
      setPositioned(true);
      // Likewise, focus only after positioning so the browser's
      // focus-triggered scroll-into-view has a correctly placed target.
      inputRef.current?.focus({ preventScroll: true });
    });
  }, [open, mode, from, to, editor, status === "idle"]);

  if (!open) return null;

  const runRequest = (request: AskAIRequest) => {
    lastRequestRef.current = request;
    run(request);
  };

  const submitPrompt = () => {
    const instruction = prompt.trim();
    if (!instruction) return;
    runRequest({
      action: "custom",
      text: selectedText || undefined,
      instruction,
    });
  };

  const runAction = (action: AskAIAction) => {
    runRequest({
      action: action.id,
      text: selectedText || undefined,
      param: action.param,
      instruction: prompt.trim() || undefined,
    });
  };

  const tryAgain = () => {
    if (lastRequestRef.current) run(lastRequestRef.current);
  };

  const insertBelow = () => {
    const text = output.trim();
    if (text) {
      const pos = mode === "selection" ? to : from;
      editor
        .chain()
        .focus()
        .insertContentAt(pos, { type: "paragraph", content: [{ type: "text", text }] })
        .run();
    }
    close();
  };

  const replaceSelection = () => {
    const text = output.trim();
    if (text) {
      editor
        .chain()
        .focus()
        .insertContentAt({ from, to }, { type: "text", text })
        .run();
    }
    close();
  };

  const groups =
    mode === "selection" && selectedText
      ? ASK_AI_SELECTION_GROUPS
      : [ASK_AI_GENERATE_GROUP];

  const panel = (
    <div
      ref={panelRef}
      className="absolute top-0 left-0 z-50 w-96 overflow-hidden rounded-xl border border-border bg-popover shadow-lg"
    >
      {positioned && (status === "idle" ? (
        <Command shouldFilter className="max-h-[24rem]">
          <div className="flex items-center gap-2 border-b border-border px-2">
            <Sparkles className="size-4 shrink-0 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && prompt.trim()) {
                  event.preventDefault();
                  submitPrompt();
                }
              }}
              placeholder={
                mode === "selection" && selectedText
                  ? "Ask AI to edit or generate…"
                  : "Ask AI to write anything…"
              }
              className="h-9 border-none px-0 shadow-none focus-visible:ring-0"
            />
            {prompt.trim() && (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="Send"
                onClick={submitPrompt}
              >
                <Send className="size-4" />
              </Button>
            )}
          </div>

          <ScrollArea className="h-[min(18rem,50vh)]">
            <CommandList className="max-h-none overflow-visible p-1">
              <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">
                No matching actions
              </CommandEmpty>
              {groups.map((group, index) => (
                <div key={group.id}>
                  {index > 0 && <CommandSeparator className="my-1" />}
                  <CommandGroup heading={group.title}>
                    {group.items.map((action, itemIndex) => (
                      <CommandItem
                        key={`${action.id}-${action.param ?? itemIndex}`}
                        value={`${group.title} ${action.label}`}
                        onSelect={() => runAction(action)}
                        className="gap-2"
                      >
                        <action.icon className="size-4 text-muted-foreground" />
                        {action.label}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </div>
              ))}
            </CommandList>
          </ScrollArea>
        </Command>
      ) : (
        <div className="flex flex-col">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <Sparkles className="size-4 shrink-0 text-primary" />
            <span className="text-sm font-medium">Ask AI</span>
            {status === "streaming" && (
              <Loader2 className="ml-auto size-3.5 shrink-0 animate-spin text-muted-foreground" />
            )}
          </div>

          <ScrollArea className="max-h-[18rem]">
            <div className="px-3 py-2 text-sm whitespace-pre-wrap">
              {error ? (
                <span className="text-destructive">{error}</span>
              ) : (
                output || (
                  <span className="text-muted-foreground">Thinking…</span>
                )
              )}
            </div>
          </ScrollArea>

          <div className="flex items-center gap-1.5 border-t border-border p-1.5">
            {status === "streaming" ? (
              <Button type="button" size="sm" variant="outline" onClick={stop}>
                <Square className="size-3.5" />
                Stop generating
              </Button>
            ) : (
              <>
                {mode === "selection" && selectedText && (
                  <Button type="button" size="sm" onClick={replaceSelection}>
                    <Replace className="size-3.5" />
                    Replace selection
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant={mode === "selection" && selectedText ? "outline" : "default"}
                  onClick={insertBelow}
                >
                  <ArrowDownToLine className="size-3.5" />
                  Insert below
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={tryAgain}>
                  <RefreshCw className="size-3.5" />
                  Try again
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Discard"
                  className="ml-auto"
                  onClick={close}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  return createPortal(panel, document.body);
}

export type { AskAIActionId };
