"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor, JSONContent } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { autoUpdate, computePosition, flip, offset, shift } from "@floating-ui/dom";
import {
  ArrowDownToLine,
  Check,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  X,
} from "../icons";
import { Button, Input, ScrollArea } from "../kit";
import { EditorList, matchesQuery, optionDomId, useActiveEntry, type EditorListGroup } from "../EditorList";
import {
  ASK_AI_LOCK,
  getAskAIPreview,
  parseAskAIOutput,
  setAskAIPreviewContent,
  topLevelBlockEnd,
  type AskAIPreview,
  type AskAIPreviewPlacement,
} from "../../../editor-core/ai/AskAIExtension";
import { editorLockPluginKey } from "../../../editor-core/lock/EditorLock";
import {
  ASK_AI_ACTIONS,
  actionRewrites,
  groupAskAIActions,
  textForAction,
  type AskAIAction,
  type AskAIActionId,
} from "./actions";
import { useAskAI } from "./useAskAI";
import type {
  AskAIRequest,
  AskAITransport,
  HttpTransportOptions,
} from "./transport";
import { collectAskAIContext, type AskAIContextOptions } from "./documentContext";
import { writingAllowed } from "./writingAllowed";
import { useTypewriter } from "./useTypewriter";
import { useMessages } from "../../../components/editor/messagesContext";
import { useDirection } from "../useDirection";
import "./ai.css";

export interface AskAIPanelProps {
  editor: Editor;
  /**
   * How requests reach your backend: `plainTextTransport`, `sseTransport`,
   * `aiSdkTransport`, or your own. Defaults to `plainTextTransport(endpoint, { headers })`.
   */
  transport?: AskAITransport;
  /** POST endpoint for the default transport. Defaults to "/api/ai". Ignored when `transport` is set. */
  endpoint?: string;
  /** Headers for the default transport, e.g. `{ Authorization: "Bearer …" }`. Ignored when `transport` is set. */
  headers?: HttpTransportOptions["headers"];
  /**
   * Surrounding document text sent as `context` with each request. Pass
   * options to change how many blocks and characters go, or `false` to send none.
   */
  context?: AskAIContextOptions | false;
  /** Menu actions. Defaults to the built-in list. The server must know each id. */
  actions?: readonly AskAIAction[];
  /** Sent on every request as `systemPrompt`. */
  systemPrompt?: string;
}

const FLOATING_MIDDLEWARE = [offset(8), flip(), shift({ padding: 8 })];

function rectFromEdges(left: number, top: number, right: number, bottom: number): DOMRect {
  const x = Math.min(left, right);
  const y = Math.min(top, bottom);
  return new DOMRect(x, y, Math.abs(right - left), Math.abs(bottom - top));
}

function hasBox(rect: DOMRect): boolean {
  return rect.width > 0 || rect.height > 0;
}

/** Viewport rect of the caret or selection the panel was opened on. */
function selectionAnchorRect(editor: Editor, from: number, to: number): DOMRect {
  const max = editor.state.doc.content.size;
  const start = editor.view.coordsAtPos(Math.max(0, Math.min(from, max)));
  const end = editor.view.coordsAtPos(Math.max(0, Math.min(to, max)));
  return rectFromEdges(
    Math.min(start.left, end.left),
    Math.min(start.top, end.top),
    Math.max(start.right, end.right),
    Math.max(start.bottom, end.bottom),
  );
}

/**
 * Where the preview-phase bar (Accept / Reject / error) should sit.
 * A `hidden` preview reports a zero rect at the window origin — ignore it
 * and use the block the preview is attached to.
 */
function previewBarRect(editor: Editor, from: number, to: number): DOMRect {
  const previewEl = editor.storage.askAI.previewElement;
  if (previewEl?.isConnected && !previewEl.hidden) {
    const rect = previewEl.getBoundingClientRect();
    // An empty preview reserves a slot. Anchor to its top edge so the bar
    // sits inside that slot (bottom-start + the 8px offset) instead of
    // below it, on top of the next block.
    if (previewEl.hasAttribute("data-empty")) {
      return new DOMRect(rect.left, rect.top, Math.max(rect.width, 1), 0);
    }
    if (hasBox(rect)) return rect;
  }

  const preview = getAskAIPreview(editor.state);
  const raw = preview ? topLevelBlockEnd(editor.state.doc, preview.to) : to || from;
  const pos = Math.max(0, Math.min(raw, editor.state.doc.content.size));
  try {
    const coords = editor.view.coordsAtPos(pos);
    const rect = rectFromEdges(coords.left, coords.top, coords.right, coords.bottom);
    if (hasBox(rect) || rect.top !== 0 || rect.left !== 0) return rect;
  } catch {
    // The position isn't in the view yet.
  }
  return selectionAnchorRect(editor, from, to);
}

/** Hides the preview and drops the Ask AI lock, if either is active. */
function releaseAskAI(editor: Editor) {
  if (editor.isDestroyed) return;
  const owners = editorLockPluginKey.getState(editor.state) ?? [];
  if (!getAskAIPreview(editor.state) && !owners.includes(ASK_AI_LOCK)) return;
  editor.chain().hideAskAIPreview().unlockEditor(ASK_AI_LOCK).run();
}

/**
 * Floating "Ask AI" panel, opened via `editor.commands.openAskAI(...)` from
 * either the slash menu ("/ai", no selection) or the formatting toolbar (a
 * text selection).
 *
 * Picking an action locks the editor and types the response into an
 * in-document preview (a decoration — the document itself is untouched);
 * the panel then becomes a control bar under that preview to Accept or
 * Reject it. Nothing is written to the document until Accept.
 */
export function AskAIPanel({
  editor,
  transport,
  endpoint,
  headers,
  context,
  actions = ASK_AI_ACTIONS,
  systemPrompt,
}: AskAIPanelProps) {
  const aiState = useEditorState({
    editor,
    // Storage is mutated in place, so copy the fields — returning the same
    // object every time would never register as a change.
    selector: ({ editor: current }) => {
      const { open, mode, from, to } = current.storage.askAI;
      return { open, mode, from, to };
    },
  });

  const allMessages = useMessages(editor);
  const dir = useDirection(editor);
  const messages = allMessages.ai;
  const { status, output, error, run, stop, reset } = useAskAI({
    transport,
    endpoint,
    headers,
    failedMessage: messages.failed,
  });
  const { visible, caughtUp } = useTypewriter(output);
  const [prompt, setPrompt] = useState("");
  const [positioned, setPositioned] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastRequestRef = useRef<AskAIRequest | null>(null);
  const queuedRef = useRef<{ id: string; param?: string } | null>(null);
  const startQueuedRef = useRef<(queued: { id: string; param?: string }) => void>(() => {});

  const { open, mode, from, to } = aiState;
  const previewing = status !== "idle";
  const typing = status === "streaming" || !caughtUp;
  const finished = (status === "done" || status === "error" || status === "truncated") && caughtUp;
  // Output arrived, then the stream failed: it's partial, so Accept needs a second look.
  const truncated = status === "truncated";

  const selectedText = useMemo(() => {
    if (!open || mode !== "selection") return "";
    return editor.state.doc.textBetween(from, to, " ");
  }, [open, mode, from, to, editor]);

  const close = useCallback(() => {
    // reset() also aborts, so an in-flight request doesn't keep running
    // unseen — and the next open starts from a clean menu, not this result.
    reset();
    setPositioned(false);
    releaseAskAI(editor);
    editor.commands.closeAskAI();
  }, [editor, reset]);

  // eslint-disable-next-line react-hooks/immutability -- it clears editor.storage, Tiptap's mutable extension storage, not React state
  useEffect(() => {
    if (open) {
      const queued = editor.storage.askAI.queuedAction;
      if (queued) {
        queuedRef.current = queued;
        // eslint-disable-next-line react-hooks/immutability -- see above
        editor.storage.askAI.queuedAction = null;
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- each open starts with an empty prompt
    setPrompt("");
    setPositioned(false);
    reset();
    // Closed some other way (e.g. a direct closeAskAI call) — never leave
    // the editor locked behind a panel that's no longer showing.
    if (!open) {
      queuedRef.current = null;
      releaseAskAI(editor);
      return;
    }
    // StrictMode runs this twice; keep the queued action so the second pass
    // starts the request again after reset() aborts the first one.
    if (queuedRef.current) startQueuedRef.current(queuedRef.current);
    // Only when the panel transitions open/closed — not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => () => releaseAskAI(editor), [editor]);

  // Feed the typed-so-far text into the in-document preview.
  useEffect(() => {
    if (!previewing) return;
    setAskAIPreviewContent(editor, visible, typing);
  }, [editor, previewing, visible, typing]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      // Once a response is pending the user must Accept or Reject it —
      // a stray click elsewhere shouldn't silently throw it away.
      if (previewing) return;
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
  }, [open, close, previewing]);

  // Menu phase: anchor once to the selection / cursor.
  useEffect(() => {
    if (!open || previewing || !panelRef.current) return;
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
      middleware: FLOATING_MIDDLEWARE,
    }).then(({ x, y }) => {
      if (!panelRef.current) return;
      Object.assign(panelRef.current.style, { left: `${x}px`, top: `${y}px` });
      // Only mount the action list once positioned: cmdk scrolls its
      // selected item into view on mount, which would otherwise jump the
      // page to the panel's unpositioned (0, 0) fallback.
      setPositioned(true);
      inputRef.current?.focus({ preventScroll: true });
    });
  }, [open, previewing, mode, from, to, editor]);

  // The preview is in the document at the caret. Bring it into view once,
  // so a short window doesn't leave the loading state below the fold.
  useEffect(() => {
    if (!open || !previewing) return;
    const frame = requestAnimationFrame(() => {
      editor.storage.askAI.previewElement?.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, previewing, editor]);

  // Preview phase: follow the preview block every frame as it grows.
  useEffect(() => {
    if (!open || !previewing || !panelRef.current) return;
    const panel = panelRef.current;
    const reference = {
      getBoundingClientRect: () => previewBarRect(editor, from, to),
    };
    const update = () =>
      computePosition(reference, panel, {
        placement: "bottom-start",
        middleware: FLOATING_MIDDLEWARE,
      }).then(({ x, y }) => {
        Object.assign(panel.style, { left: `${x}px`, top: `${y}px` });
      });
    return autoUpdate(reference, panel, update, { animationFrame: true });
  }, [open, previewing, from, to, editor]);

  // The action list, filtered by the prompt; arrows and Enter in the input move and choose.
  const actionGroups = groupAskAIActions(actions, mode === "selection" && selectedText.length > 0, allMessages);
  const query = prompt.trim();
  const listGroups: EditorListGroup[] = actionGroups.map((group) => ({
    id: group.id,
    title: group.title,
    entries: group.items
      .filter((entry) => !query || matchesQuery(`${group.title} ${entry.label}`, query))
      .map((entry) => ({
        id: `${entry.id}-${entry.param ?? entry.label}`,
        content: (
          <>
            <entry.icon className="size-4 text-muted-foreground" />
            {entry.label}
          </>
        ),
      })),
  }));
  const listEntries = listGroups.flatMap((group) => group.entries);
  const { active, setActive, move, keyboardMoves } = useActiveEntry(listEntries);
  const [listId, setListId] = useState<string | null>(null);

  if (!open) return null;

  const rewritesSelection = (actionId: string) => {
    if (actionId === "custom") return true;
    const action = actions.find((entry) => entry.id === actionId);
    return action ? actionRewrites(action) : false;
  };

  const previewTarget = (actionId: string): AskAIPreview => {
    const diff = actions.find((entry) => entry.id === actionId)?.diff && selectedText ? selectedText : undefined;
    if (mode === "selection" && selectedText) {
      return {
        placement: rewritesSelection(actionId) ? "replace" : "below",
        from,
        to,
        ...(diff ? { diff } : {}),
      };
    }
    // Generating on an empty line fills that line instead of adding below it.
    const $from = editor.state.doc.resolve(from);
    const block = $from.depth >= 1 ? $from.node(1) : null;
    if (block?.type.name === "paragraph" && block.content.size === 0) {
      const start = $from.before(1);
      return { placement: "replace", from: start, to: start + block.nodeSize };
    }
    return { placement: "below", from, to: from };
  };

  const runRequest = (base: AskAIRequest) => {
    if (!writingAllowed(editor)) return;
    const action = actions.find((entry) => entry.id === base.action);
    const documentText = editor.state.doc.textBetween(0, editor.state.doc.content.size, "\n\n");
    const request: AskAIRequest = {
      ...base,
      text: textForAction(action, base.text ?? "", documentText),
      ...(systemPrompt ? { systemPrompt } : {}),
      ...(context === false ? {} : { context: collectAskAIContext(editor.state.doc, from, to, context) }),
    };
    lastRequestRef.current = request;
    editor
      .chain()
      .lockEditor(ASK_AI_LOCK)
      .showAskAIPreview(previewTarget(request.action))
      .run();
    run(request);
  };

  const submitPrompt = () => {
    const instruction = prompt.trim();
    if (!instruction) return;
    runRequest({ action: "custom", text: selectedText || undefined, instruction });
  };

  // eslint-disable-next-line react-hooks/refs -- latest-value ref: written each render, read only in effects and event handlers
  startQueuedRef.current = (queued) => {
    if (!actions.some((entry) => entry.id === queued.id)) return;
    runRequest({
      action: queued.id,
      param: queued.param,
      text: selectedText || undefined,
    });
  };

  const tryAgain = () => {
    if (lastRequestRef.current) run(lastRequestRef.current);
  };

  const accept = (placementOverride?: AskAIPreviewPlacement) => {
    // Read the remapped range — collaborators may have edited meanwhile.
    const preview = getAskAIPreview(editor.state);
    const blocks = parseAskAIOutput(editor, output).content ?? [];
    // Unlock in its own transaction first: the lock filters out any
    // document change dispatched while it's still held.
    close();
    if (!preview || blocks.length === 0) return;

    const placement = placementOverride ?? preview.placement;
    const { doc } = editor.state;

    if (placement === "below") {
      editor.chain().insertContentAt(topLevelBlockEnd(doc, preview.to), blocks).focus().run();
      return;
    }

    const node = doc.nodeAt(preview.from);
    const replacesWholeBlock =
      !!node?.isBlock && preview.from + node.nodeSize === preview.to;
    // A one-paragraph rewrite of a selection inside a paragraph should stay
    // inline, not split the surrounding paragraph into three.
    const content: JSONContent[] =
      !replacesWholeBlock && blocks.length === 1 && blocks[0].type === "paragraph"
        ? (blocks[0].content ?? [])
        : blocks;
    editor
      .chain()
      .insertContentAt({ from: preview.from, to: preview.to }, content)
      .focus()
      .run();
  };

  const chooseAction = (id: string | null) => {
    for (const group of actionGroups) {
      const entry = group.items.find((item) => `${item.id}-${item.param ?? item.label}` === id);
      if (entry) {
        runRequest({
          action: entry.id,
          param: entry.param,
          text: selectedText || undefined,
          instruction: prompt.trim() || undefined,
        });
        return;
      }
    }
  };
  const placement = getAskAIPreview(editor.state)?.placement;

  const panel = (
    <div
      dir={dir}
      ref={panelRef}
      className={
        previewing
          ? "absolute top-0 left-0 z-50 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border border-border bg-popover shadow-lg"
          : "absolute top-0 left-0 z-50 w-96 overflow-hidden rounded-xl border border-border bg-popover shadow-lg"
      }
    >
      {positioned &&
        (!previewing ? (
          <div data-slot="ask-ai" className="flex max-h-[24rem] flex-col">
            <div className="border-b border-border p-2">
              <div className="flex items-center gap-1.5 rounded-lg bg-background px-2 ring-1 ring-border/70 focus-within:ring-ring/40 dark:bg-background">
                <Sparkles className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <Input
                  ref={inputRef}
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  role="combobox"
                  aria-expanded="true"
                  aria-autocomplete="list"
                  aria-controls={listId ?? undefined}
                  aria-activedescendant={listId && active ? optionDomId(listId, active) : undefined}
                  aria-label={allMessages.toolbar.askAI}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && prompt.trim()) {
                      event.preventDefault();
                      submitPrompt();
                    } else if (event.key === "Enter" && active) {
                      event.preventDefault();
                      chooseAction(active);
                    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      event.preventDefault();
                      move(event.key === "ArrowDown" ? 1 : -1);
                    }
                  }}
                  placeholder={
                    mode === "selection" && selectedText
                      ? messages.placeholderSelection
                      : messages.placeholder
                  }
                  className="h-9 border-0 bg-transparent px-0 text-sm font-normal shadow-none placeholder:font-normal focus-visible:border-transparent focus-visible:ring-0 md:text-sm dark:bg-transparent"
                />
                {prompt.trim() ? (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={messages.send}
                    onClick={submitPrompt}
                  >
                    <Send className="size-3.5" />
                  </Button>
                ) : null}
              </div>
            </div>

            <ScrollArea className="h-[min(18rem,50vh)]">
              <EditorList
                slot="ask-ai"
                label={messages.listLabel}
                groups={listGroups}
                active={active}
                onHover={setActive}
                onChoose={chooseAction}
                empty={messages.noResults}
                keyboardMoves={keyboardMoves}
                onListId={setListId}
              />
            </ScrollArea>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 p-1.5">
            {truncated && finished ? (
              <span className="px-1.5 text-sm text-destructive" role="alert" title={error ?? undefined}>
                {messages.cutOff}
              </span>
            ) : error && !truncated ? (
              <span className="px-1.5 text-sm text-destructive">{error}</span>
            ) : typing ? (
              <span className="flex items-center gap-2 px-1.5 text-sm text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                {messages.writing}
              </span>
            ) : null}

            {status === "streaming" && (
              <Button type="button" size="sm" variant="outline" onClick={stop}>
                <Square className="size-3.5" />
                {messages.stop}
              </Button>
            )}

            {finished && (!error || truncated) && output.trim() && (
              <>
                <Button type="button" size="sm" variant={truncated ? "outline" : "default"} onClick={() => accept()}>
                  <Check className="size-3.5" />
                  {truncated ? messages.acceptAnyway : messages.accept}
                </Button>
                {placement === "replace" && mode === "selection" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => accept("below")}
                  >
                    <ArrowDownToLine className="size-3.5" />
                    {messages.insertBelow}
                  </Button>
                )}
              </>
            )}

            {finished && (
              <Button type="button" size="sm" variant="ghost" onClick={tryAgain}>
                <RefreshCw className="size-3.5" />
                {messages.tryAgain}
              </Button>
            )}

            <Button type="button" size="sm" variant="ghost" onClick={close}>
              <X className="size-3.5" />
              {messages.reject}
            </Button>
          </div>
        ))}
    </div>
  );

  return createPortal(panel, document.body);
}

export type { AskAIActionId };
