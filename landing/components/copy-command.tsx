"use client";

import { Check, Copy } from "../../editor/src/components/editor/icons";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export function CopyCommand({
  command,
  className,
}: {
  command: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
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
        "group flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-border/80 bg-muted/50 py-1 pr-1 pl-3 text-left",
        "transition-[border-color,background-color] duration-100 ease-out",
        "hover:border-primary/30 hover:bg-muted/70",
        "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        copied && "border-primary/30 bg-primary/5",
        className,
      )}
    >
      <span className="min-w-0 flex-1 truncate font-mono text-[13px] leading-none tracking-tight text-foreground/90">
        {command}
      </span>
      <span
        aria-hidden
        className={cn(
          "relative grid size-7 shrink-0 place-items-center rounded-lg bg-background text-muted-foreground",
          "transition-[color,background-color] duration-100 ease-out",
          "group-hover:text-foreground group-active:bg-muted",
          copied &&
            "bg-primary text-primary-foreground group-hover:bg-primary group-hover:text-primary-foreground group-active:bg-primary",
        )}
      >
        <Copy
          className={cn(
              "col-start-1 row-start-1 size-3.5 transition-opacity duration-100 ease-out",
            copied ? "opacity-0" : "opacity-100",
          )}
        />
        <Check
          className={cn(
            "col-start-1 row-start-1 size-3.5 transition-opacity duration-100 ease-out",
            copied ? "opacity-100" : "opacity-0",
          )}
          strokeWidth={2.5}
        />
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied" : ""}
      </span>
    </button>
  );
}
