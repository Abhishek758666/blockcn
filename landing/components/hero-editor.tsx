"use client";

import {
  Editor,
  useEditor,
  createBlockcnEditor,
  createMemoryVersionStore,
  media,
  table,
  excalidraw,
  ai,
  columns,
  math,
  mentions,
  toc,
  comments,
  versions,
  linkPreview,
  pages,
  CommentsLayer,
  CommentsSidebar,
  ExportMenu,
  HistoryPanel,
  DEFAULT_EDITOR_CONTENT,
  type JSONContent,
} from "@blockcn/editor";
import { useEffect, useRef, useState } from "react";
import {
  AtSign,
  Columns2,
  FileText,
  History,
  Image as ImageIcon,
  Link2,
  ListTree,
  MessageSquare,
  PanelLeft,
  PenLine,
  RotateCcw,
  Sigma,
  Sparkles,
  Table,
  ArrowRight,
} from "lucide-react";
import { Logo } from "@/components/Blocks/logo";
import { PLAYGROUND_URL } from "@/lib/site";

const PEOPLE = [
  { id: "ada", label: "Ada Lovelace" },
  { id: "grace", label: "Grace Hopper" },
  { id: "katherine", label: "Katherine Johnson" },
  { id: "alan", label: "Alan Turing" },
];

const PAGES = [
  { id: "welcome", title: "Welcome", icon: "📄" },
  { id: "notes", title: "Notes", icon: "📝" },
];

const previewUser = () => ({ id: "local-user", name: "You" });

const kit = createBlockcnEditor({
  addons: [
    table(),
    media({ embedAllowlist: ["openstreetmap.org", "google.com"] }),
    excalidraw(),
    ai(),
    columns(),
    math(),
    mentions({
      fetchMentions: (query) => {
        const needle = query.trim().toLowerCase();
        return PEOPLE.filter((person) => !needle || person.label.toLowerCase().includes(needle) || person.id.includes(needle));
      },
    }),
    toc(),
    comments({ getCurrentUser: previewUser, chrome: false }),
    versions({
      storage: createMemoryVersionStore(),
      getCurrentUser: previewUser,
      chrome: false,
    }),
    linkPreview({
      fetchMetadata: async (url) => {
        try {
          return { title: new URL(url).hostname.replace(/^www\./, "") };
        } catch {
          return { title: url };
        }
      },
    }),
    pages({
      slash: false,
      fetchPages: (query) => {
        const needle = query.trim().toLowerCase();
        return PAGES.filter((page) => page.title.toLowerCase().includes(needle));
      },
    }),
  ],
});

function headingText(node: JSONContent) {
  return node.content?.map((child) => child.text ?? "").join("") ?? "";
}

/** Playground starter with the cover, stopping before the Writing section. */
function playgroundContent(): JSONContent {
  const content = [...(DEFAULT_EDITOR_CONTENT.content ?? [])];
  const writing = content.findIndex(
    (node) => node.type === "heading" && headingText(node) === "Writing",
  );
  const preview = writing === -1 ? content : content.slice(0, writing);
  return {
    ...DEFAULT_EDITOR_CONTENT,
    content: [
      ...preview,
    ],
  };
}

const PLAYGROUND_CONTENT = playgroundContent();

const ADDON_GROUPS = [
  {
    label: "Writing",
    items: [
      { label: "Table", icon: Table },
      { label: "Columns", icon: Columns2 },
      { label: "Math", icon: Sigma },
      { label: "Contents", icon: ListTree },
      { label: "Ask AI", icon: Sparkles },
    ],
  },
  {
    label: "Media",
    items: [
      { label: "Media", icon: ImageIcon },
      { label: "Whiteboard", icon: PenLine },
      { label: "Link preview", icon: Link2 },
    ],
  },
  {
    label: "Review",
    items: [
      { label: "Comments", icon: MessageSquare },
      { label: "Mentions", icon: AtSign },
      { label: "Versions", icon: History },
      { label: "Pages", icon: FileText },
    ],
  },
] as const;

const INCLUDED_ADDONS = ADDON_GROUPS.map((group) => group.items).flat();

function AddonPoint({
  label,
  icon: Icon,
  compact = false,
}: {
  label: string;
  icon: (typeof INCLUDED_ADDONS)[number]["icon"];
  compact?: boolean;
}) {
  return (
    <li className={compact ? "flex items-center gap-1.5 py-px text-[12px] leading-4 text-foreground" : "flex items-center gap-2 py-0.5 text-[13px] leading-5 text-foreground"}>
      <Icon aria-hidden className={compact ? "size-3 shrink-0 text-muted-foreground" : "size-3.5 shrink-0 text-muted-foreground"} />
      <span className="min-w-0 truncate">{label}</span>
    </li>
  );
}

type HeroEditorInstance = ReturnType<typeof useEditor>;

/** Keep the cover unselected, matching the playground's opening caret. */
function startBelowCover(editor: HeroEditorInstance) {
  if (!editor || editor.isDestroyed) return;
  const first = editor.state.doc.firstChild;
  if (!first || first.type.name !== "image") return;
  // Position just inside the next block. The cover itself is a node selection.
  editor.commands.setTextSelection(first.nodeSize + 1);
  editor.commands.blur();
}

/**
 * Browsers scroll the page to follow the caret. The preview scrolls on its
 * own, so put the page back where it was while someone is typing.
 */
function usePinnedPageScroll(editor: HeroEditorInstance) {
  const windowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = windowRef.current;
    if (!editor || !box) return;

    let pinned: number | null = null;
    let release: ReturnType<typeof setTimeout> | undefined;
    const pin = () => {
      pinned ??= window.scrollY;
      clearTimeout(release);
      release = setTimeout(() => (pinned = null), 400);
    };
    const restore = () => {
      if (pinned !== null && window.scrollY !== pinned) window.scrollTo({ top: pinned, behavior: "instant" });
    };
    box.addEventListener("keydown", pin, true);
    box.addEventListener("beforeinput", pin, true);
    window.addEventListener("scroll", restore, { passive: true });

    return () => {
      clearTimeout(release);
      box.removeEventListener("keydown", pin, true);
      box.removeEventListener("beforeinput", pin, true);
      window.removeEventListener("scroll", restore);
    };
  }, [editor]);

  return windowRef;
}

function DocumentsToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const label = `${open ? "Collapse" : "Expand"} documents sidebar`;
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-expanded={open}
      aria-controls="hero-left-sidebar"
      onClick={onToggle}
      className="hidden size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex"
    >
      <PanelLeft className="size-4" aria-hidden />
    </button>
  );
}

function PlaygroundSidebar({ open, onReset }: { open: boolean; onReset: () => void }) {
  return (
    <aside
      id="hero-left-sidebar"
      inert={!open}
      className={`hidden w-[150px] shrink-0 flex-col gap-7 overflow-y-auto px-4 py-5 motion-safe:transition-[margin-inline-start,opacity] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex ${
        open ? "ms-0 opacity-100" : "-ms-[140px] opacity-0"
      }`}
    >
      <div className="flex items-center gap-2">
        <Logo size={22} />
        <span className="font-semibold tracking-tight">Blockcn</span>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Documents</p>
        <div className="flex items-center gap-1">
          <ExportMenu iconOnly />
          <HistoryPanel iconOnly />
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset document"
            className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-foreground transition-colors hover:bg-muted"
          >
            <RotateCcw className="size-4" aria-hidden />
          </button>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Editor features</h2>
        <div className="flex flex-col gap-3 pt-1">
          {ADDON_GROUPS.map((group) => (
            <div key={group.label} className="flex flex-col gap-0.5">
              <p className="border-t pt-2 text-[0.65rem] font-medium tracking-wide text-muted-foreground uppercase">
                {group.label}
              </p>
              <ul className="flex flex-col" aria-label={`${group.label} add-ons`}>
                {group.items.map((item) => (
                  <AddonPoint key={item.label} label={item.label} icon={item.icon} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

export function HeroEditor() {
  const [documentsOpen, setDocumentsOpen] = useState(true);
  const editor = useEditor({
    extensions: kit.extensions,
    content: PLAYGROUND_CONTENT,
    immediatelyRender: false,
    // The preview window scrolls itself. Keep the page from jumping to the caret.
    editorProps: { handleScrollToSelection: () => true },
    onCreate: ({ editor: created }) => startBelowCover(created),
  });
  const windowRef = usePinnedPageScroll(editor);
  const [toolbarSize, setToolbarSize] = useState<"small" | "medium" | "wide">("small");

  useEffect(() => {
    const box = windowRef.current;
    if (!editor || !box) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      setToolbarSize(width >= 540 ? "wide" : width >= 340 ? "medium" : "small");
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [editor, windowRef]);

  useEffect(() => {
    startBelowCover(editor);
  }, [editor]);

  const reset = () => {
    editor?.commands.setContent(PLAYGROUND_CONTENT);
    startBelowCover(editor);
    windowRef.current?.scrollTo({ top: 0 });
  };

  return (
    <Editor editor={editor}>
      <div className="flex h-full min-h-0 [--hero-header-height:calc(2.75rem+1px)] p-[10px] text-foreground max-md:p-[6px] lg:ps-0">
        <PlaygroundSidebar open={documentsOpen} onReset={reset} />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[16px] border border-black/[0.06] bg-white dark:border-white/[0.07] dark:bg-[#1e1e1d] max-md:rounded-[12px]">
          <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3 lg:hidden">
            <Logo size={20} />
            <span className="text-sm font-semibold tracking-tight">Blockcn</span>
            <span className="rounded-full border px-2 py-0.5 text-[0.7rem] text-muted-foreground">Playground</span>
            <button
              type="button"
              onClick={reset}
              aria-label="Reset document"
              className="ms-auto inline-flex size-8 items-center justify-center rounded-md border border-border"
            >
              <RotateCcw className="size-4" aria-hidden />
            </button>
          </div>
          <div className="border-b border-border px-3 py-2 lg:hidden">
            <p className="mb-1 text-[0.65rem] font-medium tracking-wide text-muted-foreground uppercase">Included add-ons</p>
            <ul className="grid grid-cols-2 gap-x-3" aria-label="Included add-ons">
              {INCLUDED_ADDONS.map((item) => (
                <AddonPoint key={item.label} label={item.label} icon={item.icon} compact />
              ))}
            </ul>
          </div>
          <div
            ref={windowRef}
            className="hero-editor-scroll relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
          >
            <div className="sticky top-0 z-20 flex h-(--hero-header-height) lg:rounded-t-[15px] items-center justify-between gap-3 border-b border-border bg-white/90 px-4 py-2 backdrop-blur-md dark:bg-[#1e1e1d]/90 md:px-8">
              <DocumentsToggle open={documentsOpen} onToggle={() => setDocumentsOpen((open) => !open)} />
              <p className="flex-1 truncate text-[13px] text-muted-foreground">Blockcn mini playground</p>
              <a
                href={PLAYGROUND_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-7 shrink-0 items-center rounded-md bg-primary px-2.5 text-[12px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Full playground
                <ArrowRight className="transition-transform duration-300 size-4 ml-2 -rotate-45" />
              </a>
            </div>
            <div className="relative pe-2 pt-4 pb-16 md:pe-6">
              <Editor.Frame>
                <Editor.Content />
                <Editor.Chrome>
                  <Editor.SideMenu />
                  <Editor.FormattingToolbar
                    items={
                      toolbarSize === "wide"
                        ? ["askAI", "separator", "bold", "italic", "underline", "strike", "code", "separator", "color", "highlight", "link", "comment"]
                        : toolbarSize === "medium"
                          ? ["askAI", "bold", "italic", "link", "comment"]
                          : ["bold", "italic", "link", "comment"]
                    }
                    onAskAI={() =>
                      editor?.commands.openAskAI({
                        mode: "selection",
                        from: editor.state.selection.from,
                        to: editor.state.selection.to,
                      })
                    }
                  />
                  {kit.chrome}
                </Editor.Chrome>
              </Editor.Frame>
              <CommentsLayer />
            </div>
          </div>
        </div>
        <aside id="hero-right-sidebar" className="hidden ms-[10px] w-[250px] shrink-0 flex-col overflow-y-auto rounded-[16px] border border-black/[0.06] bg-white px-4 dark:border-white/[0.07] dark:bg-[#1e1e1d] pb-5 xl:flex">
          <CommentsSidebar className="[&>div:first-child]:h-(--hero-header-height) [&>div:first-child]:-mx-4 [&>div:first-child]:border-b [&>div:first-child]:px-3" />
          <Editor.Stats className="mt-auto border-t border-border pt-3 text-[12px] text-muted-foreground" />
        </aside>
      </div>
    </Editor>
  );
}
