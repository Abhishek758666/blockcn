"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useEditorContext } from "../../../components/editor/editorContext";
import { useMessages } from "../../../components/editor/messagesContext";
import { chooseLinkPreview, dismissLinkPreview, embeddable, linkPrompt, subscribeLinkPrompt, type LinkPreviewChoice } from "./prompt";

const CHOICES: LinkPreviewChoice[] = ["link", "mention", "bookmark", "embed"];

/** The paste menu. Escape inserts a link. Typing somewhere else drops the URL. */
export function LinkPreviewMenu() {
  const editor = useEditorContext();
  const messages = useMessages(editor);
  const prompt = useSyncExternalStore(
    (listener) => subscribeLinkPrompt(editor, listener),
    () => linkPrompt(editor),
    () => null,
  );
  const root = useRef<HTMLDivElement>(null);
  const buttons = useRef<HTMLButtonElement[]>([]);

  useEffect(() => {
    if (!prompt) return;
    buttons.current[0]?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (root.current?.contains(event.target as Node)) return;
      dismissLinkPreview(editor);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [editor, prompt]);

  if (!prompt) return null;
  const items = CHOICES.filter((choice) => choice !== "embed" || embeddable(editor, prompt.url));

  return (
    <div
      ref={root}
      role="menu"
      aria-label={messages.linkPreview.menu}
      className="fixed bottom-4 inset-x-4 z-30 mx-auto flex w-fit gap-1 rounded-md border border-border bg-popover p-1 shadow-md"
      onKeyDown={(event) => {
        const index = buttons.current.findIndex((button) => button === document.activeElement);
        if (event.key === "ArrowDown" || event.key === "ArrowRight") {
          event.preventDefault();
          buttons.current[(index + 1) % items.length]?.focus();
        } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
          event.preventDefault();
          buttons.current[(index - 1 + items.length) % items.length]?.focus();
        } else if (event.key === "Escape") {
          event.preventDefault();
          dismissLinkPreview(editor);
        }
      }}
    >
      {items.map((choice, index) => (
        <button
          key={choice}
          ref={(node) => {
            if (node) buttons.current[index] = node;
          }}
          type="button"
          role="menuitem"
          className="rounded-md px-2 py-1 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          onClick={() => void chooseLinkPreview(editor, choice)}
        >
          {messages.linkPreview[choice]}
        </button>
      ))}
    </div>
  );
}
