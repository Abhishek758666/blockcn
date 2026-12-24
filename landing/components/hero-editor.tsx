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
  suggestions,
  linkPreview,
  pages,
  CommentsLayer,
  CommentsSidebar,
  ExportMenu,
  HistoryPanel,
  DEFAULT_EDITOR_CONTENT,
  type JSONContent,
} from "@blockcn/editor";
import { useEffect, useRef } from "react";
import {
  ArrowRightLeft,
  AtSign,
  Columns2,
  History,
  Image as ImageIcon,
  ListTree,
  MessageSquare,
  Pencil,
  PenLine,
  RotateCcw,
  Sigma,
  Sparkles,
  Table,
  GitPullRequest,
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
    suggestions({ getCurrentUser: previewUser, chrome: false }),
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
      {
        type: "image",
        attrs: {
          src: "/og.webp",
          alt: "Blockcn: the block editor you own, built on Tiptap and shadcn/ui",
        },
      },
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
      { label: "AI", icon: Sparkles },
    ],
  },
  {
    label: "Media",
    items: [
      { label: "Media", icon: ImageIcon },
      { label: "Whiteboard", icon: PenLine },
    ],
  },
  {
    label: "Review",
    items: [
      { label: "Comments", icon: MessageSquare },
      { label: "Suggestions", icon: GitPullRequest },
      { label: "Mentions", icon: AtSign },
      { label: "Versions", icon: History },
    ],
  },
] as const;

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

function PlaygroundSidebar({ onReset }: { onReset: () => void }) {
  return (
    <aside className="hidden w-[232px] shrink-0 flex-col gap-7 overflow-y-auto border-e border-border px-4 py-5 lg:flex">
      <div className="flex items-center gap-2">
        <Logo size={22} />
        <span className="font-semibold tracking-tight">Blockcn</span>
        <span className="rounded-full border px-2 py-0.5 text-[0.7rem] whitespace-nowrap text-muted-foreground">
          Playground
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Documents</p>
        <div className="flex items-center gap-1">
          <span
            aria-hidden
            className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-foreground"
          >
            <Pencil className="size-4" />
          </span>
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
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Add-ons</p>
          <p className="text-xs text-muted-foreground">All on</p>
        </div>
        <div className="flex flex-col gap-3 pt-1">
          {ADDON_GROUPS.map((group) => (
            <div key={group.label} className="flex flex-col gap-0.5">
              <p className="border-t pt-2 text-[0.65rem] font-medium tracking-wide text-muted-foreground uppercase">
                {group.label}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-xs">
                    <Icon aria-hidden className="size-3.5 shrink-0 text-foreground" />
                    <span className="min-w-0 flex-1 truncate text-foreground">{item.label}</span>
                    <span aria-hidden className="relative h-4 w-7 shrink-0 rounded-full bg-primary">
                      <span className="absolute top-0.5 start-3.5 size-3 rounded-full bg-background shadow-sm" />
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
          <div className="flex flex-col gap-0.5 border-t pt-2">
            <p className="text-[0.65rem] font-medium tracking-wide text-muted-foreground uppercase">Direction</p>
            <div className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-xs">
              <ArrowRightLeft aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate text-muted-foreground">Right to left</span>
              <span aria-hidden className="relative h-4 w-7 shrink-0 rounded-full bg-muted-foreground/25">
                <span className="absolute top-0.5 start-0.5 size-3 rounded-full bg-background shadow-sm" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

export function HeroEditor() {
  const editor = useEditor({
    extensions: kit.extensions,
    content: PLAYGROUND_CONTENT,
    immediatelyRender: false,
    // The preview window scrolls itself. Keep the page from jumping to the caret.
    editorProps: { handleScrollToSelection: () => true },
    onCreate: ({ editor: created }) => startBelowCover(created),
  });
  const windowRef = usePinnedPageScroll(editor);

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
      <div className="flex h-full min-h-0 bg-background text-foreground">
        <PlaygroundSidebar onReset={reset} />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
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
          <div
            ref={windowRef}
            className="hero-editor-scroll relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
          >
            <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-background/90 px-4 py-2 backdrop-blur-md md:px-8">
              <p className="truncate text-[13px] text-muted-foreground">Welcome to Blockcn</p>
              <a
                href={PLAYGROUND_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-7 shrink-0 items-center rounded-md bg-primary px-2.5 text-[12px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Open playground
              </a>
            </div>
            <div className="relative px-2 pt-4 pb-16 md:px-6">
              <Editor.Frame>
                <Editor.Content />
                <Editor.Chrome>
                  <Editor.SideMenu />
                  <Editor.FormattingToolbar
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
        <aside className="hidden w-[240px] shrink-0 flex-col overflow-y-auto border-s border-border px-4 py-5 xl:flex">
          <CommentsSidebar />
          <Editor.Stats className="mt-auto border-t border-border pt-3 text-[12px] text-muted-foreground" />
        </aside>
      </div>
    </Editor>
  );
}
