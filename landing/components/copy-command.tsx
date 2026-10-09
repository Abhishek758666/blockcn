"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function CopyCommand({
  command,
  className,
}: {
  command: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable (e.g. insecure context) — nothing to do.
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? "Copied" : `Copy: ${command}`}
      className={cn(
        "group flex w-full items-center justify-between gap-3 rounded-xl border bg-card px-4 py-2 text-left font-mono text-[13px] text-foreground/90 shadow-sm transition-all hover:border-primary/40 hover:shadow-md active:scale-[0.99]",
        className,
      )}
    >
      <span className="truncate">
        <span className="select-none text-primary">$</span> {command}
      </span>
      <span className="relative flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors group-hover:text-primary">
        <Check
          className={cn(
            "absolute size-3.5 transition-all duration-200",
            copied ? "scale-100 opacity-100" : "scale-50 opacity-0",
          )}
        />
        <Copy
          className={cn(
            "size-3.5 transition-all duration-200",
            copied ? "scale-50 opacity-0" : "scale-100 opacity-100",
          )}
        />
      </span>
    </button>
  );
}
