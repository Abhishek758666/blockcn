import { cn } from "@/lib/utils";

/** Shown in place of an install command while the editor is still in development. */
export function ComingSoon({ className }: { className?: string }) {
  return (
    <div
      role="status"
      className={cn(
        "flex w-full min-w-0 items-center rounded-xl border border-border/80 bg-muted/50 px-3 py-2",
        className,
      )}
    >
      <span className="truncate font-mono text-[13px] leading-none tracking-tight text-foreground/90">
        Coming soon
      </span>
    </div>
  );
}
