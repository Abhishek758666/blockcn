"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { setPopupAria } from "../../editor-core/popup";
import { ScrollArea } from "./kit";
import { EditorList, optionDomId, useActiveEntry, type EditorListGroup } from "./EditorList";
import type { SlashCategory, SlashItem } from "../../editor-core/slash/items";
import { BlockIconView } from "./coreIcons";

export interface SlashMenuHandle {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

/** Narrows the items the suggestion plugin already matched. */
export type SlashMenuFilter = (items: SlashItem[], query: string, editor: Editor) => SlashItem[];

/** Replaces the icon, label, and description inside one slash row. */
export type SlashMenuRenderItem = (item: SlashItem) => ReactNode;

interface SlashMenuProps {
  categories: SlashCategory[];
  items: SlashItem[];
  command: (item: SlashItem) => void;
  /** Shown when nothing matches. */
  noResults?: string;
  /** Replaces the empty message. A string or your own element. */
  emptyState?: ReactNode;
  /** Replaces the contents of one row. Keyboard selection stays on the row. */
  renderItem?: SlashMenuRenderItem;
  /** Accessible name of the list. */
  listLabel?: string;
  /** The editor typing into this menu: it gets combobox ARIA pointing at the list while open. */
  editor?: Editor;
}

/**
 * Categorized slash menu (Basic / Media / Advanced, depending on which
 * addons are installed) with Lucide icons and short descriptions —
 * Notion-style block picker. The caret stays in the editor, which drives the list.
 */
export const SlashMenu = forwardRef<SlashMenuHandle, SlashMenuProps>(
  ({ categories: allCategories, items, command, noResults = "No matching blocks", emptyState, renderItem, listLabel = "Blocks", editor }, ref) => {
    const categories = useMemo(() => {
      const allowed = new Set(items.map((item) => item.id));
      return allCategories
        .map((category) => ({
          ...category,
          items: category.items.filter((item) => allowed.has(item.id)),
        }))
        .filter((category) => category.items.length > 0) as SlashCategory[];
    }, [allCategories, items]);

    const flatItems = useMemo(() => categories.flatMap((category) => category.items), [categories]);
    const entries = useMemo(
      () => flatItems.map((item) => ({ id: item.id, disabled: item.disabled, content: null })),
      [flatItems],
    );
    // Suggestion re-sends a fresh `items` array on every editor transaction (including remote
    // collaboration updates); the highlight resets only when the visible items change.
    const { active, setActive, move, keyboardMoves } = useActiveEntry(entries);

    const groups: EditorListGroup[] = categories.map((category) => ({
      id: category.id,
      title: category.title,
      entries: category.items.map((item) => ({
        id: item.id,
        disabled: item.disabled,
        content: renderItem ? (
          renderItem(item)
        ) : (
          <>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground shadow-xs">
              <BlockIconView icon={item.icon} className="size-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-sm font-medium leading-none">{item.label}</span>
              <span className="truncate text-xs text-muted-foreground">{item.description}</span>
            </span>
            {item.shortcut ? (
              <kbd className="ms-auto shrink-0 text-xs text-muted-foreground" translate="no">
                {item.shortcut}
              </kbd>
            ) : null}
          </>
        ),
      })),
    }));

    const choose = (id: string | null) => {
      const item = flatItems.find((entry) => entry.id === id);
      if (item && !item.disabled) command(item);
    };

    // The caret stays in the editor, so the editor points screen readers at
    // the list and its highlighted option (aria-activedescendant).
    const [listId, setListId] = useState<string | null>(null);
    const onListId = useCallback((id: string) => setListId(id), []);
    useLayoutEffect(() => {
      if (!editor || !listId) return;
      setPopupAria(editor, { controls: listId, active: active ? optionDomId(listId, active) : null });
    });
    useEffect(() => () => {
      if (editor) setPopupAria(editor, null);
    }, [editor]);

    useImperativeHandle(ref, () => ({
      onKeyDown: (event: KeyboardEvent) => {
        // "No matching blocks": Enter and arrows belong to the editor.
        if (flatItems.length === 0) return false;
        if (event.key === "ArrowUp") {
          move(-1);
          return true;
        }
        if (event.key === "ArrowDown") {
          move(1);
          return true;
        }
        if (event.key === "Enter") {
          choose(active);
          return true;
        }
        return false;
      },
    }));

    return (
      <div
        data-slot="slash-menu"
        className="w-80 max-w-[calc(100vw-16px)] overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg"
      >
        <ScrollArea className="h-[min(20rem,50vh)]">
          <EditorList
            slot="slash-menu"
            label={listLabel}
            groups={groups}
            active={active}
            onHover={setActive}
            onChoose={choose}
            empty={emptyState ?? noResults}
            keyboardMoves={keyboardMoves}
            optionClassName="gap-3 rounded-lg px-2 py-2"
            onListId={onListId}
          />
        </ScrollArea>
      </div>
    );
  },
);
SlashMenu.displayName = "SlashMenu";
