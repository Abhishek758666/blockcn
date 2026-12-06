import { useState, type ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { Check, ChevronDown, Link2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useEditorContext } from "@/components/editor/editorContext";
import { useMessages } from "@/components/editor/messagesContext";
import { suggestionMode, suggestionsOf } from "@/components/editor/suggestions/suggestionExtension";
import type { SuggestionMode } from "@/components/editor/suggestions/suggestionTypes";
import {
  DEMO_ADDON_IDS,
  DEMO_LANGUAGES,
  collaborateSearch,
  demoAddonLabel,
  readDemoParams,
  setLang,
  toggleAddon,
  toggleParam,
  type DemoLang,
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
      data-i18n-ignore=""
      className="flex w-full min-w-0 flex-col gap-7"
    >
      <Row label="Add-ons">
        {DEMO_ADDON_IDS.map((id) => (
          <Chip key={id} on={params.addons.has(id)} onClick={() => go(toggleAddon(window.location.search, id))}>
            {demoAddonLabel(id)}
          </Chip>
        ))}
        <Chip on={params.dir === "rtl"} onClick={() => go(toggleParam(window.location.search, "dir", "rtl"))}>
          RTL
        </Chip>
      </Row>
      <Row label="Language">
        <LanguageMenu lang={params.lang ?? "en"} onPick={(lang) => go(setLang(window.location.search, lang))} />
      </Row>
      <section className="flex flex-col gap-2 rounded-lg border bg-card p-3">
        <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Collaborate</h2>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {params.room
            ? "This tab is in a shared room. Copy the link and open it in a second tab. Both tabs edit the same document."
            : "Start a room from this document, then open the link in a second tab. Anyone with the link can type here with you."}
        </p>
        {params.room ? (
          <Button type="button" size="sm" variant="outline" className="w-full" onClick={copyLink}>
            {copied ? <Check aria-hidden /> : <Link2 aria-hidden />}
            {copied ? "Copied" : "Copy link"}
          </Button>
        ) : (
          <Button type="button" size="sm" className="w-full" onClick={collaborate}>
            <Users aria-hidden />
            Start a room
          </Button>
        )}
      </section>
    </div>
  );
}

function LanguageMenu({ lang, onPick }: { lang: DemoLang; onPick: (lang: DemoLang) => void }) {
  const current = DEMO_LANGUAGES.find((language) => language.id === lang) ?? DEMO_LANGUAGES[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="w-full justify-between">
          {current.label}
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-64 w-52">
        <DropdownMenuRadioGroup value={lang} onValueChange={(value) => onPick(value as DemoLang)}>
          {DEMO_LANGUAGES.map((language) => (
            <DropdownMenuRadioItem key={language.id} value={language.id}>
              {language.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Editing, suggesting, and viewing. Viewing and the read-only link are one
 * control: both mean the document cannot be edited. Without the suggestions
 * add-on, only that lock remains.
 */
export function PlaygroundMode({ storageId }: { storageId: string }) {
  const editor = useEditorContext();
  const messages = useMessages(editor).suggestions;
  const installed = Boolean(suggestionsOf(editor));
  const mode = useEditorState({ editor, selector: ({ editor: current }) => suggestionMode(current) });
  const readOnly = readDemoParams(window.location.search).readOnly;
  const selected: SuggestionMode | "readonly" = !installed ? (readOnly ? "viewing" : "editing") : readOnly ? "viewing" : mode;

  function go(search: string) {
    if (editor) saveDemo(storageId, editor.getJSON());
    window.location.assign(search ? `/?${search}` : "/");
  }

  function choose(next: SuggestionMode) {
    // Viewing and the read-only link lock the document the same way, so one button does both.
    if (!installed || next === "viewing" || readOnly) {
      if (next === "viewing" && readOnly) return;
      go(toggleParam(window.location.search, "readonly", "1"));
      return;
    }
    editor?.commands.setSuggestionMode(next);
  }

  if (!installed) {
    return (
      <Chip on={readOnly} onClick={() => choose("viewing")}>
        Read-only
      </Chip>
    );
  }

  const modes: SuggestionMode[] = ["editing", "suggesting", "viewing"];
  return (
    <div role="group" aria-label={messages.modeLabel} className="flex w-fit gap-0.5 rounded-md bg-muted p-0.5 lg:w-full">
      {modes.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={selected === value}
          className={cn(
            "flex-1 rounded-sm px-2 py-0.5 text-xs focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            selected === value ? "bg-background shadow-sm" : "text-muted-foreground",
          )}
          onClick={() => choose(value)}
        >
          {messages[value]}
        </button>
      ))}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase max-lg:sr-only">{label}</h2>
      <div className="flex min-w-0 flex-wrap gap-1">{children}</div>
    </section>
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
