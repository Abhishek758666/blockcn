import { Extension, type Editor } from "@tiptap/core";
import Suggestion, { type SuggestionOptions } from "@tiptap/suggestion";
import { positionPopup as position, setPopupAria } from "../popup";
import { domSlashMenu } from "./domSlashMenu";
import type { SlashMenuFilter, SlashMenuRenderer, SlashMenuRenderItem, SlashMenuView } from "./slashView";
import {
  availableSlashCategories,
  filterSlashCategories,
  filterSlashItems,
  localizeSlashCategories,
  mergeSlashCategories,
  type SlashCategory,
  type SlashItem,
} from "./items";
import { getMessages } from "../i18n/I18n";
import { editorDirection } from "../direction";
import { acceptSlashItem } from "../hooks/blockHooks";
import { readSlashRecents, rememberSlashItem, withSlashRecents } from "./slashRecent";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    slashCommand: {
      /** Adds or replaces a slash category without rebuilding the editor. */
      addSlashCategory: (category: SlashCategory) => ReturnType;
      /** Sets the runtime filter, row renderer, and empty state. `null` clears one. */
      setSlashMenu: (options: {
        filterItems?: SlashMenuFilter | null;
        renderItem?: SlashMenuRenderItem | null;
        emptyState?: unknown;
      }) => ReturnType;
    };
  }

  interface Storage {
    slashCommand: {
      extraCategories: SlashCategory[];
      filterItems?: SlashMenuFilter;
      renderItem?: SlashMenuRenderItem;
      emptyState?: unknown;
    };
  }
}

/** Items the slash menu would show for `query`, including categories added at runtime. */
export function slashItems(editor: Editor, query: string): SlashItem[] {
  const storage = editor.storage.slashCommand;
  const extension = editor.extensionManager.extensions.find((item) => item.name === "slashCommand");
  const configured = (extension?.options.categories ?? []) as SlashCategory[];
  const messages = getMessages(editor);
  let categories = availableSlashCategories(
    localizeSlashCategories(mergeSlashCategories([configured, storage?.extraCategories ?? []]), messages),
    editor,
  );
  if (!query.trim() && extension?.options.recent !== false) {
    categories = withSlashRecents(categories, readSlashRecents(), messages.slash.categories.recent ?? "Recently used");
  }
  const found = filterSlashItems(categories, query);
  return storage?.filterItems?.(found, query, editor) ?? found;
}

/**
 * Whether the menu stays open for `query` (the text after "/"). Spaces are allowed so labels like
 * "Heading 2", "2 columns", and "Table of contents" can be typed, but the menu closes on "/ " (a
 * slash in prose), on two spaces in a row, and when a query with a space matches nothing.
 */
export function slashQueryAllowed(editor: Editor, query: string): boolean {
  if (!/\s/.test(query)) return true;
  if (/^\s/.test(query) || /\s\s/.test(query)) return false;
  return slashItems(editor, query).length > 0;
}

export interface SlashCommandOptions {
  categories: SlashCategory[];
  /** `false` hides the Recently used section and does not write localStorage. */
  recent?: boolean;
  /** Popup implementation. The default is a DOM menu, so the core does not import React. */
  renderMenu?: SlashMenuRenderer | null;
  suggestion: Omit<SuggestionOptions, "editor" | "items" | "render">;
}

/**
 * Wraps @tiptap/suggestion to detect a leading "/" and render the SlashMenu
 * React popup at the caret position, positioned with floating-ui.
 */
export const SlashCommand = Extension.create<SlashCommandOptions>({
  name: "slashCommand",

  addOptions() {
    return {
      categories: [],
      recent: true,
      renderMenu: null,
      suggestion: {
        char: "/",
        startOfLine: false,
        allowSpaces: true,
        allow: ({ editor, state, range }) =>
          slashQueryAllowed(editor, state.doc.textBetween(range.from, range.to).slice(1)),
        command: ({ editor, range, props }) => {
          props.command(editor, range);
        },
      },
    };
  },

  addStorage() {
    return { extraCategories: [] };
  },

  addCommands() {
    return {
      addSlashCategory: (category) => () => {
        const list: SlashCategory[] = this.storage.extraCategories;
        const index = list.findIndex((item) => item.id === category.id);
        if (index >= 0) list[index] = category;
        else list.push(category);
        return true;
      },
      setSlashMenu: (options) => () => {
        if ("filterItems" in options) this.storage.filterItems = options.filterItems ?? undefined;
        if ("renderItem" in options) this.storage.renderItem = options.renderItem ?? undefined;
        if ("emptyState" in options) this.storage.emptyState = options.emptyState;
        return true;
      },
    };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    const categories = (query: string) => {
      const messages = getMessages(editor);
      let list = availableSlashCategories(
        localizeSlashCategories(
          mergeSlashCategories([this.options.categories, this.storage.extraCategories]),
          messages,
        ),
        editor,
      );
      if (!query.trim() && this.options.recent !== false) {
        list = withSlashRecents(list, readSlashRecents(), messages.slash.categories.recent ?? "Recently used");
      }
      return filterSlashCategories(list, query);
    };

    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
        items: ({ query }: { query: string }) => slashItems(editor, query),
        render: () => {
          let view: SlashMenuView | null = null;
          let anchor: HTMLElement | null = null;
          const renderer = this.options.renderMenu ?? domSlashMenu;
          const recent = this.options.recent;

          return {
            onStart: (props) => {
              anchor = document.createElement("div");
              anchor.style.position = "absolute";
              anchor.style.zIndex = "50";
              // Outside the editor, so give it the editor's direction (floating-ui's "start" follows it).
              anchor.dir = editorDirection(props.editor);
              document.body.appendChild(anchor);
              view = renderer(menuProps(props), anchor);
              const rect = props.clientRect?.();
              if (rect) position(anchor, rect);
            },
            onUpdate: (props) => {
              view?.update(menuProps(props));
              const rect = props.clientRect?.();
              if (rect && anchor) position(anchor, rect);
            },
            onKeyDown: (props) => {
              if (props.event.key === "Escape") {
                setPopupAria(editor, null);
                anchor?.remove();
                return true;
              }
              return view?.onKeyDown(props.event) ?? false;
            },
            onExit: () => {
              setPopupAria(editor, null);
              anchor?.remove();
              view?.destroy();
              view = null;
            },
          };

          function menuProps(props: { query: string; items: SlashItem[]; command: (item: SlashItem) => void; editor: Editor }) {
            return {
              categories: categories(props.query),
              noResults: getMessages(editor).slash.noResults,
              emptyState: editor.storage.slashCommand?.emptyState,
              renderItem: editor.storage.slashCommand?.renderItem,
              listLabel: getMessages(editor).slash.listLabel,
              editor,
              query: props.query,
              items: props.items,
              command: (item: SlashItem) => {
                if (recent !== false) rememberSlashItem(item.id);
                acceptSlashItem(editor, item, () => props.command(item));
              },
            };
          }
        },
      }),
    ];
  },
});

