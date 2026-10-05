"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { CheckIcon, CopyIcon } from "@/components/landing/icons";

export function CopyCommand({ command, className }: { command: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable (e.g. insecure context) — fail silently.
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        "group flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left font-mono text-[13px] text-foreground/90 shadow-sm transition-all hover:border-brand/40 hover:shadow-md active:scale-[0.99] sm:text-sm",
        className
      )}
    >
      <span className="truncate">
        <span className="select-none text-brand">$</span> {command}
      </span>
      <span className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors group-hover:text-brand">
        <CheckIcon
          className={cn(
            "absolute size-3.5 transition-all duration-200",
            copied ? "scale-100 opacity-100" : "scale-50 opacity-0"
          )}
        />
        <CopyIcon
          className={cn(
            "size-3.5 transition-all duration-200",
            copied ? "scale-50 opacity-0" : "scale-100 opacity-100"
          )}
        />
      </span>
    </button>
  );
}
