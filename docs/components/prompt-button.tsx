"use client";

import { BorderBeam } from "border-beam";
import { useEffect, useRef, useState } from "react";
import { Check, Sparkles } from "../../editor/src/components/editor/icons";

export function PromptButton({ prompt, textOnly = false }: { prompt: string; textOnly?: boolean }) {
  const [copied, setCopied] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(prompt);
    } catch {
      dialog.current?.showModal();
      text.current?.select();
    }
  }

  const done = copied === prompt;
  return (
    <>
      {textOnly ? (
        <button type="button" onClick={copy} aria-live="polite" className="cursor-pointer underline underline-offset-4">
          {done ? "Prompt copied" : "Copy prompt"}
        </button>
      ) : (
        <BorderBeam size="line" className="prompt-beam inline-flex shrink-0 rounded-lg">
          <button type="button" onClick={copy} aria-live="polite"
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-fd-border bg-fd-card px-3 text-xs font-medium hover:bg-fd-muted">
            {done ? <Check size={16} className="text-emerald-600" /> : <Sparkles size={16} className="text-fd-primary" />}
            {done ? "Prompt copied" : "Copy prompt"}
          </button>
        </BorderBeam>
      )}
      <dialog ref={dialog} aria-label="Copy prompt manually"
        className="fixed inset-0 m-auto w-[min(90vw,36rem)] rounded-xl border bg-fd-card p-4 text-sm text-fd-foreground backdrop:bg-black/40">
        <p>Clipboard access is unavailable. Copy the selected prompt manually.</p>
        <textarea ref={text} aria-label="Agent prompt" readOnly value={prompt} className="my-3 h-[45vh] w-full rounded-lg border p-3 font-mono text-xs" />
        <button type="button" onClick={() => dialog.current?.close()} className="cursor-pointer rounded-md border px-3 py-2">Close</button>
      </dialog>
    </>
  );
}
