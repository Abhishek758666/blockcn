import { useState, type ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { Check, Link2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DEMO_ADDON_IDS,
  collaborateSearch,
  demoAddonLabel,
  readDemoParams,
  toggleAddon,
  toggleParam,
} from "@/demo/params";
import { saveDemo } from "@/demo/storage";

/**
 * Demo-only controls. Strings stay here, inside `data-i18n-ignore`, because
 * they are not part of the editor that `shadcn add` copies.
 */
export function DemoBar({ editor, storageId }: { editor: EditorInstance | null; storageId: string }) {
  const params = readDemoParams(window.location.search);
  const [copied, setCopied] = useState(false);

  function go(search: string) {
    if (editor) saveDemo(storageId, editor.getJSON());
    const next = search ? `/?${search}` : "/";
    window.location.assign(next);
  }

  function collaborate() {
    const room = crypto.randomUUID().slice(0, 8);
    if (editor) saveDemo(room, editor.getJSON());
    go(collaborateSearch(window.location.search, room));
  }

  function copyLink() {
    const url = new URL(window.location.href);
    url.searchParams.delete("seed");
    void navigator.clipboard?.writeText(url.toString()).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div
      role="group"
      aria-label="Demo settings"
      data-demo-bar=""
      className="flex w-full min-w-0 flex-col gap-3 rounded-xl border bg-muted/30 p-3 sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-2.5">
        <Row label="Add-ons">
          {DEMO_ADDON_IDS.map((id) => (
            <Chip key={id} on={params.addons.has(id)} onClick={() => go(toggleAddon(window.location.search, id))}>
              {demoAddonLabel(id)}
            </Chip>
          ))}
        </Row>
        <Row label="Options">
          <Chip on={params.dir === "rtl"} onClick={() => go(toggleParam(window.location.search, "dir", "rtl"))}>
            RTL
          </Chip>
          <Chip on={params.lang === "de"} onClick={() => go(toggleParam(window.location.search, "lang", "de"))}>
            {params.lang === "de" ? "English" : "Deutsch"}
          </Chip>
          <Chip on={params.readOnly} onClick={() => go(toggleParam(window.location.search, "readonly", "1"))}>
            Read-only
          </Chip>
        </Row>
      </div>
      {params.room ? (
        <Button type="button" size="sm" variant="outline" className="shrink-0 self-start" onClick={copyLink}>
          {copied ? <Check aria-hidden /> : <Link2 aria-hidden />}
          {copied ? "Copied" : "Copy link"}
        </Button>
      ) : (
        <Button type="button" size="sm" className="shrink-0 self-start" onClick={collaborate}>
          <Users aria-hidden />
          Collaborate
        </Button>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
      <span className="w-16 shrink-0 text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </span>
      <div className="flex min-w-0 flex-wrap gap-1">{children}</div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full border px-2.5 text-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        on
          ? "border-primary/25 bg-primary/10 font-medium text-foreground hover:bg-primary/15"
          : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {on ? <Check aria-hidden className="-ms-0.5 size-3" /> : null}
      {children}
    </button>
  );
}
