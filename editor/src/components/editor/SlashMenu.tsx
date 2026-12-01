import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { setPopupAria } from "../../editor-core/popup";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { ScrollArea } from "@/components/ui/scroll-area";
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
 * Notion-style block picker built on shadcn Command.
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

    const flatItems = useMemo(
      () => categories.flatMap((category) => category.items),
      [categories],
    );

    const [selectedIndex, setSelectedIndex] = useState(0);
    const rootRef = useRef<HTMLDivElement>(null);
    // Only keyboard navigation should scroll the list; hovering must not.
    const scrollOnSelect = useRef(false);

    // Suggestion re-sends a fresh `items` array on every editor transaction
    // (including remote collaboration updates), so reset only when the
    // visible items actually change, not on every new array.
    const itemsKey = flatItems.map((item) => item.id).join("\n");
    useEffect(() => {
      const firstEnabled = flatItems.findIndex((item) => !item.disabled);
      setSelectedIndex(firstEnabled >= 0 ? firstEnabled : 0);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [itemsKey]);

    useEffect(() => {
      if (!scrollOnSelect.current) return;
      scrollOnSelect.current = false;
      const selected = rootRef.current?.querySelector<HTMLElement>(
        '[data-slot="command-item"][data-selected="true"]',
      );
      selected?.scrollIntoView({ block: "nearest" });
    }, [selectedIndex]);

    const select = (index: number) => {
      const item = flatItems[index];
      if (!item || item.disabled) return;
      command(item);
    };

    const moveSelection = (delta: number) => {
      if (flatItems.length === 0) return;
      let next = selectedIndex;
      for (let step = 0; step < flatItems.length; step++) {
        next = (next + delta + flatItems.length) % flatItems.length;
        if (!flatItems[next]?.disabled) break;
      }
      scrollOnSelect.current = true;
      setSelectedIndex(next);
    };

    // The caret stays in the editor, so the editor points screen readers at
    // the list and its highlighted option (aria-activedescendant).
    const activeId = flatItems[selectedIndex]?.id;
    useLayoutEffect(() => {
      const root = rootRef.current;
      if (!editor || !root) return;
      const list = root.querySelector<HTMLElement>("[cmdk-list]");
      const option = activeId
        ? root.querySelector<HTMLElement>(`[cmdk-item][data-value="${CSS.escape(activeId)}"]`)
        : null;
      if (list?.id) setPopupAria(editor, { controls: list.id, active: option?.id ?? null });
    });
    useEffect(() => () => {
      if (editor) setPopupAria(editor, null);
    }, [editor]);

    useImperativeHandle(ref, () => ({
      onKeyDown: (event: KeyboardEvent) => {
        // "No matching blocks": Enter and arrows belong to the editor.
        if (flatItems.length === 0) return false;
        if (event.key === "ArrowUp") {
          moveSelection(-1);
          return true;
        }
        if (event.key === "ArrowDown") {
          moveSelection(1);
          return true;
        }
        if (event.key === "Enter") {
          select(selectedIndex);
          return true;
        }
        return false;
      },
    }));

    let runningIndex = 0;

    return (
      <Command
        ref={rootRef}
        shouldFilter={false}
        // Keep cmdk's own selection (which drives data-selected and follows
        // the pointer) in sync with ours so there is a single source of truth.
        value={flatItems[selectedIndex]?.id ?? ""}
        onValueChange={(value) => {
          const index = flatItems.findIndex((item) => item.id === value);
          if (index >= 0 && !flatItems[index].disabled) setSelectedIndex(index);
        }}
        className="w-80 max-w-[calc(100vw-16px)] overflow-hidden rounded-xl border border-border bg-popover shadow-lg"
      >
        <ScrollArea className="h-[min(20rem,50vh)]">
          <CommandList className="max-h-none overflow-visible p-1" label={listLabel}>
            <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">
              {emptyState ?? noResults}
            </CommandEmpty>

            {categories.map((category, categoryIndex) => (
              <div key={category.id}>
                {/* Decorative: a separator role isn't allowed inside a listbox. */}
                {categoryIndex > 0 && <div aria-hidden="true" className="-mx-1 my-1 h-px bg-border" />}
                <CommandGroup heading={category.title}>
                  {category.items.map((item) => {
                    const index = runningIndex++;
                    return (
                      <CommandItem
                        key={item.id}
                        value={item.id}
                        disabled={item.disabled}
                        onSelect={() => select(index)}
                        className="cursor-pointer gap-3 rounded-lg px-2 py-2 aria-selected:bg-accent data-[selected=true]:bg-accent data-[disabled=true]:opacity-45"
                      >
                        {renderItem ? (
                          renderItem(item)
                        ) : (
                          <>
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground shadow-xs">
                              <BlockIconView icon={item.icon} className="size-4" />
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                              <span className="truncate text-sm font-medium leading-none">
                                {item.label}
                              </span>
                            <span className="truncate text-xs text-muted-foreground">
                              {item.description}
                            </span>
                          </span>
                          {item.shortcut ? (
                            <kbd className="ms-auto shrink-0 text-xs text-muted-foreground" translate="no">
                              {item.shortcut}
                            </kbd>
                          ) : null}
                          </>
                        )}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </div>
            ))}
          </CommandList>
        </ScrollArea>
      </Command>
    );
  },
);
SlashMenu.displayName = "SlashMenu";
