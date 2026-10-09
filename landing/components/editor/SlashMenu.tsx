import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/editor/ui/command";
import { ScrollArea } from "@/components/editor/ui/scroll-area";
import type { SlashCategory, SlashItem } from "@/editor-core/slash/items";

export interface SlashMenuHandle {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

interface SlashMenuProps {
  categories: SlashCategory[];
  items: SlashItem[];
  command: (item: SlashItem) => void;
}

/**
 * Categorized slash menu (Basic / Media / Advanced, depending on which
 * addons are installed) with Lucide icons and short descriptions —
 * Notion-style block picker built on shadcn Command.
 */
export const SlashMenu = forwardRef<SlashMenuHandle, SlashMenuProps>(
  ({ categories: allCategories, items, command }, ref) => {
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

    useEffect(() => {
      const firstEnabled = flatItems.findIndex((item) => !item.disabled);
      setSelectedIndex(firstEnabled >= 0 ? firstEnabled : 0);
    }, [flatItems]);

    useEffect(() => {
      const selected = document.querySelector<HTMLElement>(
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
      setSelectedIndex(next);
    };

    useImperativeHandle(ref, () => ({
      onKeyDown: (event: KeyboardEvent) => {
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
        shouldFilter={false}
        className="w-80 overflow-hidden rounded-xl border border-border bg-popover shadow-lg"
      >
        <ScrollArea className="h-[min(20rem,50vh)]">
          <CommandList className="max-h-none overflow-visible p-1">
            <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">
              No matching blocks
            </CommandEmpty>

            {categories.map((category, categoryIndex) => (
              <div key={category.id}>
                {categoryIndex > 0 && <CommandSeparator className="my-1" />}
                <CommandGroup heading={category.title}>
                  {category.items.map((item) => {
                    const index = runningIndex++;
                    const Icon = item.icon;
                    const isSelected = index === selectedIndex;

                    return (
                      <CommandItem
                        key={item.id}
                        value={item.id}
                        disabled={item.disabled}
                        onSelect={() => select(index)}
                        onMouseEnter={() => {
                          if (!item.disabled) setSelectedIndex(index);
                        }}
                        data-selected={isSelected}
                        className="cursor-pointer gap-3 rounded-lg px-2 py-2 aria-selected:bg-accent data-[selected=true]:bg-accent data-[disabled=true]:opacity-45"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground shadow-xs">
                          <Icon className="size-4" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="truncate text-sm font-medium leading-none">
                            {item.label}
                          </span>
                          <span className="truncate text-xs text-muted-foreground">
                            {item.description}
                          </span>
                        </span>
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
