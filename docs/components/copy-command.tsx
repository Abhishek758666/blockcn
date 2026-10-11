'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';

export function CopyCommand({ command, className }: { command: string; className?: string }) {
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
      aria-label={copied ? 'Copied' : `Copy: ${command}`}
      className={cn(
        'group flex w-full items-center justify-between gap-3 rounded-xl border bg-fd-card px-4 py-3 text-left font-mono text-[13px] shadow-sm transition-colors hover:border-fd-primary/50',
        className,
      )}
    >
      <span className="truncate">
        <span className="select-none text-fd-primary">$ </span>
        {command}
      </span>
      <span className="flex size-6 shrink-0 items-center justify-center text-fd-muted-foreground group-hover:text-fd-primary">
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </span>
    </button>
  );
}
