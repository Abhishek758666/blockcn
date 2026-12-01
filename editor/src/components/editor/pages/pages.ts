import { Extension, type Editor, type Extensions } from "@tiptap/core";
import { Plugin, PluginKey, type Transaction } from "@tiptap/pm/state";
import Suggestion from "@tiptap/suggestion";
import { FileText } from "lucide-react";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";
import { SLASH_CATEGORY_ADVANCED, SLASH_CATEGORY_ORDER, type SlashCategory } from "../../../editor-core/slash/items";
import { bindExportRegistry } from "../../../lib/export/registry";
import { pageSuggestionRenderer } from "./menu";
import { PageLink, PageMention } from "./nodes";
import { refreshPageAttrs } from "./refresh";
import { pageSerializers } from "./serialize";
import type { PageChoice, PageItem, PagesOptions } from "./types";

export type { CreatePage, FetchPages, PageItem, PagesOptions } from "./types";
export { refreshPageAttrs } from "./refresh";

let warnedMissingFetchPages = false;

/** Once per process, outside production. A JS caller can omit the function and otherwise get no pages. */
export function warnMissingFetchPages(fetchPages: PagesOptions["fetchPages"] | undefined) {
  if (fetchPages || process.env.NODE_ENV === "production" || warnedMissingFetchPages) return;
  warnedMissingFetchPages = true;
  console.warn("pages() requires fetchPages.");
}

/** Search results, plus a create row when the title is new and `createPage` is set. */
export async function pageChoices(
  query: string,
  options: Pick<PagesOptions, "fetchPages" | "createPage">,
): Promise<PageChoice[]> {
  const pages: PageChoice[] = (await options.fetchPages(query)).slice(0, 8).map((page) => ({
    id: page.id,
    title: page.title,
    icon: page.icon,
  }));
  const trimmed = query.trim();
  const exact = pages.some((page) => page.title.toLowerCase() === trimmed.toLowerCase());
  if (options.createPage && trimmed && !exact) pages.push({ id: `create:${trimmed}`, title: trimmed, create: true });
  return pages;
}

function rangeStill(editor: Editor, range: { from: number; to: number }): boolean {
  const size = editor.state.doc.content.size;
  if (range.from < 0 || range.to > size || range.from > range.to) return false;
  return editor.state.doc.textBetween(range.from, range.to).startsWith("[[");
}

/** Follows `range` while `createPage` is in flight, so typing around `[[` does not drop the insert. */
function trackRange(editor: Editor, range: { from: number; to: number }) {
  const current = { from: range.from, to: range.to };
  const onTransaction = ({ transaction }: { transaction: Transaction }) => {
    // Bias right: a character typed at either edge stays outside the start and inside the end.
    current.from = transaction.mapping.map(current.from, 1);
    current.to = transaction.mapping.map(current.to, 1);
  };
  editor.on("transaction", onTransaction);
  return {
    get: () => current,
    stop: () => editor.off("transaction", onTransaction),
  };
}

/** Replaces the `[[` query with a mention, or a block when the slash item opened it. */
export async function applyPageChoice(
  editor: Editor,
  range: { from: number; to: number },
  choice: PageChoice,
): Promise<boolean> {
  if (!editor.isEditable || isEditorLocked(editor) || !rangeStill(editor, range)) return false;
  const storage = editor.storage.pages;
  // Captured before any await. Dismissing the popup clears `asBlock`, and a
  // createPage call yields before the choice is inserted.
  const asBlock = Boolean(storage?.asBlock);
  if (storage) storage.asBlock = false;
  let page: PageItem = choice;
  let liveRange = range;
  if (choice.create) {
    if (!storage?.createPage) return false;
    const tracked = trackRange(editor, range);
    try {
      page = await storage.createPage(choice.title);
    } catch {
      return false;
    } finally {
      tracked.stop();
    }
    liveRange = tracked.get();
    if (editor.isDestroyed || !editor.isEditable || isEditorLocked(editor) || !rangeStill(editor, liveRange)) return false;
  }
  const attrs = { id: page.id, title: page.title, icon: page.icon ?? "", missing: false };
  const node = { type: asBlock ? "pageLink" : "pageMention", attrs };
  return editor
    .chain()
    .focus()
    .insertContentAt(liveRange, asBlock ? node : [node, { type: "text", text: " " }])
    .run();
}

const pageSuggestionKey = new PluginKey("pageSuggestion");

export const Pages = Extension.create<PagesOptions>({
  name: "pages",

  addOptions() {
    return { fetchPages: () => [] };
  },

  addStorage() {
    return {
      fetchPages: this.options.fetchPages,
      fetchPagesById: this.options.fetchPagesById,
      createPage: this.options.createPage,
      onNavigate: this.options.onNavigate,
      asBlock: false,
    };
  },

  onCreate() {
    queueMicrotask(() => {
      if (!this.editor.isDestroyed) void refreshPageAttrs(this.editor);
    });
  },

  addProseMirrorPlugins() {
    const options = this.options;
    const editor = this.editor;
    return [
      Suggestion<PageChoice, PageChoice>({
        pluginKey: pageSuggestionKey,
        editor: this.editor,
        char: "[[",
        allowSpaces: true,
        allow: ({ state, range }) => !state.doc.resolve(range.from).parent.type.spec.code,
        items: ({ query }) => pageChoices(query, options),
        command: ({ editor, range, props }) => {
          void applyPageChoice(editor, range, props);
        },
        render: pageSuggestionRenderer(),
      }),
      new Plugin({
        appendTransaction(_transactions, oldState, newState) {
          const was = pageSuggestionKey.getState(oldState) as { active?: boolean } | undefined;
          const now = pageSuggestionKey.getState(newState) as { active?: boolean } | undefined;
          // The slash item sets this so the next choice is a block. Closing the
          // popup without choosing must not leave it set for a later inline [[.
          if (was?.active && !now?.active && editor.storage.pages) editor.storage.pages.asBlock = false;
          return null;
        },
      }),
    ];
  },
});

export const PAGE_SLASH_CATEGORY: SlashCategory = {
  id: SLASH_CATEGORY_ADVANCED,
  title: "Advanced",
  order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED],
  items: [
    {
      id: "pageLink",
      type: "pageLink",
      label: "Page",
      description: "Link to another page",
      keywords: ["page", "link", "subpage", "advanced"],
      icon: FileText,
      category: SLASH_CATEGORY_ADVANCED,
      command: (editor, range) => {
        editor.storage.pages.asBlock = true;
        editor.chain().focus().deleteRange(range).insertContent("[[").run();
      },
    },
  ],
};

export function createPageExtensions(options: PagesOptions): Extensions {
  warnMissingFetchPages(options.fetchPages);
  return [
    PageMention,
    PageLink,
    Pages.configure(options),
    bindExportRegistry("pages", { serializers: pageSerializers }),
  ];
}
