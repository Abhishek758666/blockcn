import { useState, type ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  ArrowRightLeft,
  AtSign,
  Check,
  ChevronDown,
  Columns2,
  Eye,
  GitPullRequest,
  History,
  Image as ImageIcon,
  Link2,
  ListTree,
  MessageSquare,
  Pencil,
  PenLine,
  Sigma,
  Sparkles,
  Table,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
  type DemoAddonId,
  type DemoLang,
} from "@/demo/params";
import { saveDemo } from "@/demo/storage";

/**
 * Demo-only controls. Strings stay here, inside `data-i18n-ignore`, because
 * they are not part of the editor that `shadcn add` copies.
 */
export function DemoBar({ editor, storageId }: { editor: EditorInstance | null; storageId: string }) {
  const params = readDemoParams(window.location.search);

  function go(search: string) {
    if (editor) saveDemo(storageId, editor.getJSON());
    const next = search ? `/?${search}` : "/";
    window.location.assign(next);
  }

  return (
    <div
      role="group"
      aria-label="Demo settings"
      data-demo-bar=""
      data-i18n-ignore=""
      className="flex w-full min-w-0 flex-col gap-7"
    >
      {/* <Row label="Language">
        <LanguageMenu lang={params.lang ?? "en"} onPick={(lang) => go(setLang(window.location.search, lang))} />
      </Row> */}
      <AddonList
        on={params.addons}
        rtl={params.dir === "rtl"}
        onToggle={(id) => go(toggleAddon(window.location.search, id))}
        onRtl={() => go(toggleParam(window.location.search, "dir", "rtl"))}
      />
    </div>
  );
}

const ADDON_ICONS: Record<DemoAddonId, LucideIcon> = {
  media: ImageIcon,
  excalidraw: PenLine,
  ai: Sparkles,
  columns: Columns2,
  math: Sigma,
  mentions: AtSign,
  toc: ListTree,
  comments: MessageSquare,
  versions: History,
  suggestions: GitPullRequest,
  table: Table,
};

/** Grouped so the sidebar lists add-ons by what they do, instead of a wrap of chips. */
const ADDON_GROUPS: { label: string; ids: DemoAddonId[] }[] = [
  { label: "Writing", ids: ["table", "columns", "math", "toc", "ai"] },
  { label: "Media", ids: ["media", "excalidraw"] },
  { label: "Review", ids: ["comments", "suggestions", "mentions", "versions"] },
];

function AddonList({
  on,
  rtl,
  onToggle,
  onRtl,
}: {
  on: Set<DemoAddonId>;
  rtl: boolean;
  onToggle: (id: DemoAddonId) => void;
  onRtl: () => void;
}) {
  const enabled = DEMO_ADDON_IDS.filter((id) => on.has(id)).length;
  const summary = enabled === DEMO_ADDON_IDS.length ? "All on" : `${enabled} of ${DEMO_ADDON_IDS.length}`;
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Add-ons</h2>
        <p className="text-xs text-muted-foreground">{summary}</p>
      </div>
      <div className="flex max-h-44 flex-col gap-3 pt-2 overflow-y-auto lg:max-h-none">
        {ADDON_GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            <p className="text-[0.65rem] border-t pt-2 font-medium tracking-wide text-muted-foreground uppercase">{group.label}</p>
            {group.ids.map((id) => (
              <AddonSwitch key={id} icon={ADDON_ICONS[id]} on={on.has(id)} onClick={() => onToggle(id)}>
                {demoAddonLabel(id)}
              </AddonSwitch>
            ))}
          </div>
        ))}
        <div className="flex flex-col gap-0.5 border-t pt-2">
          <p className="text-[0.65rem] font-medium tracking-wide text-muted-foreground uppercase">Direction</p>
          <AddonSwitch icon={ArrowRightLeft} on={rtl} onClick={onRtl}>
            Right to left
          </AddonSwitch>
        </div>
      </div>
    </section>
  );
}

function AddonSwitch({
  icon: Icon,
  on,
  onClick,
  children,
}: {
  icon: LucideIcon;
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-start text-xs outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Icon aria-hidden className={cn("size-3.5 shrink-0", on ? "text-foreground" : "text-muted-foreground")} />
      <span className={cn("min-w-0 flex-1 truncate", on ? "text-foreground" : "text-muted-foreground")}>{children}</span>
      <span
        aria-hidden
        className={cn("relative h-4 w-7 shrink-0 rounded-full transition-colors", on ? "bg-primary" : "bg-muted-foreground/25")}
      >
        <span className={cn("absolute top-0.5 size-3 rounded-full bg-background shadow-sm transition-transform", on ? "start-3.5" : "start-0.5")} />
      </span>
    </button>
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

const MODE_ICONS: Record<SuggestionMode, LucideIcon> = {
  editing: Pencil,
  suggesting: GitPullRequest,
  viewing: Eye,
};

/**
 * Editing, suggesting, and viewing, as an icon that opens a menu. Viewing and
 * the read-only link are one control: both mean the document cannot be edited.
 * Without the suggestions add-on, only editing and viewing remain.
 */
export function PlaygroundMode({ storageId }: { storageId: string }) {
  const editor = useEditorContext();
  const messages = useMessages(editor).suggestions;
  const installed = Boolean(suggestionsOf(editor));
  const mode = useEditorState({ editor, selector: ({ editor: current }) => suggestionMode(current) });
  const readOnly = readDemoParams(window.location.search).readOnly;
  const selected: SuggestionMode = !installed || readOnly ? (readOnly ? "viewing" : "editing") : mode;
  const modes: SuggestionMode[] = installed ? ["editing", "suggesting", "viewing"] : ["editing", "viewing"];
  const Icon = MODE_ICONS[selected];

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

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label={`${messages.modeLabel}: ${messages[selected]}`}>
              <Icon />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{messages[selected]}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="start" className="w-44">
        <DropdownMenuRadioGroup value={selected} onValueChange={(value) => choose(value as SuggestionMode)}>
          {modes.map((value) => {
            const ItemIcon = MODE_ICONS[value];
            return (
              <DropdownMenuRadioItem key={value} value={value}>
                <ItemIcon />
                {messages[value]}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Start a shared room, or copy the link once this tab is already in one. */
export function CollaborateControl({ editor, storageId }: { editor: EditorInstance | null; storageId: string }) {
  const params = readDemoParams(window.location.search);
  const [copied, setCopied] = useState(false);

  function go(search: string) {
    if (editor) saveDemo(storageId, editor.getJSON());
    window.location.assign(search ? `/?${search}` : "/");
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

  const hint = params.room
    ? "Copy the link and open it in a second tab. Both tabs edit the same document."
    : "Start a room from this document, then open the link in a second tab.";

  return (
    <div className="ms-auto" data-i18n-ignore="">
      <Tooltip>
        <TooltipTrigger asChild>
          {params.room ? (
            <Button type="button" size="sm" variant="outline" onClick={copyLink}>
              {copied ? <Check aria-hidden /> : <Link2 aria-hidden />}
              {copied ? "Copied" : "Copy link"}
            </Button>
          ) : (
            <Button type="button" size="sm" onClick={collaborate}>
              <Users aria-hidden />
              Start a room
            </Button>
          )}
        </TooltipTrigger>
        <TooltipContent>{hint}</TooltipContent>
      </Tooltip>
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

