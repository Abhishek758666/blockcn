"use client";

/**
 * The list behind the slash menu and Ask AI: a grouped listbox whose highlighted option is
 * driven from outside (the editor, or a text input), so focus never moves into it.
 *
 * It uses no component library, so it is the same in the Radix, Base UI, and React Aria builds.
 * Screen readers reach it through aria-activedescendant on whatever keeps focus.
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type EditorListEntry = {
  id: string;
  disabled?: boolean;
  content: ReactNode;
};

export type EditorListGroup = {
  id: string;
  title: string;
  entries: EditorListEntry[];
};

/** The DOM id of an option, for aria-activedescendant. */
export function optionDomId(listId: string, entryId: string) {
  return `${listId}-option-${entryId.replace(/[^\w-]/g, "_")}`;
}

/**
 * Highlight state for a list whose keyboard focus lives elsewhere. Resets to the first enabled
 * entry when the set of entries changes; `move` skips disabled entries and wraps.
 *
 * The reset is applied during render. A `useEffect` would leave Enter one frame behind: the menu
 * already shows the filtered rows, but the key handler still highlights the previous list and
 * swallows Enter without choosing anything (`/code`, `/table`, `/callout`).
 */
export function useActiveEntry(entries: EditorListEntry[]) {
  const key = entries.map((entry) => `${entry.id}:${entry.disabled ? 1 : 0}`).join("\n");
  const firstId = entries.find((entry) => !entry.disabled)?.id ?? null;
  const [storedKey, setStoredKey] = useState(key);
  const [active, setActiveState] = useState<string | null>(firstId);
  // Bumped on keyboard moves only: the list scrolls for those, not for hover.
  const [keyboardMoves, setKeyboardMoves] = useState(0);
  const storedEnabled = active != null && entries.some((entry) => entry.id === active && !entry.disabled);
  const resolved = storedKey === key && storedEnabled ? active : firstId;
  const setActive = (id: string | null) => {
    setStoredKey(key);
    setActiveState(id);
  };
  const move = (delta: number) => {
    if (entries.length === 0) return;
    let index = entries.findIndex((entry) => entry.id === resolved);
    for (let step = 0; step < entries.length; step++) {
      index = (index + delta + entries.length) % entries.length;
      if (!entries[index]?.disabled) break;
    }
    setKeyboardMoves((count) => count + 1);
    setStoredKey(key);
    setActiveState(entries[index]?.id ?? null);
  };
  return { active: resolved, setActive, move, keyboardMoves };
}

type EditorListProps = {
  /** Prefix for `data-slot`: the list is `${slot}-list`, each option `${slot}-item`. */
  slot: string;
  label: string;
  groups: EditorListGroup[];
  active: string | null;
  /** The pointer moved over an option. */
  onHover: (id: string) => void;
  onChoose: (id: string) => void;
  empty: ReactNode;
  /** `keyboardMoves` from useActiveEntry: the active option scrolls into view when it changes. */
  keyboardMoves?: number;
  className?: string;
  optionClassName?: string;
  /** Called with the list's DOM id once it is rendered. */
  onListId?: (id: string) => void;
};

export function EditorList({
  slot,
  label,
  groups,
  active,
  onHover,
  onChoose,
  empty,
  keyboardMoves = 0,
  className,
  optionClassName,
  onListId,
}: EditorListProps) {
  const listId = `blockcn-list-${useId().replace(/:/g, "")}`;
  const root = useRef<HTMLDivElement>(null);
  const visible = useMemo(() => groups.filter((group) => group.entries.length > 0), [groups]);

  useEffect(() => onListId?.(listId), [listId, onListId]);

  const activeRef = useRef(active);
  // eslint-disable-next-line react-hooks/refs -- latest-value ref: written each render, read only in effects and event handlers
  activeRef.current = active;
  useEffect(() => {
    const current = activeRef.current;
    if (keyboardMoves === 0 || !current) return;
    root.current?.querySelector<HTMLElement>(`#${CSS.escape(optionDomId(listId, current))}`)?.scrollIntoView({ block: "nearest" });
  }, [keyboardMoves, listId]);

  return (
    <div ref={root} className={className}>
      <div id={listId} role="listbox" aria-label={label} data-slot={`${slot}-list`} className="p-1">
        {visible.length === 0 ? (
          <div role="presentation" className="py-6 text-center text-sm text-muted-foreground">
            {empty}
          </div>
        ) : null}
        {visible.map((group, groupIndex) => {
          const headingId = `${listId}-group-${groupIndex}`;
          return (
            <div key={group.id}>
              {/* Decorative: a separator role isn't allowed inside a listbox. */}
              {groupIndex > 0 ? <div aria-hidden="true" className="-mx-1 my-1 h-px bg-border" /> : null}
              <div role="group" aria-labelledby={headingId} className="overflow-hidden p-1 text-foreground">
                <div id={headingId} role="presentation" className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                  {group.title}
                </div>
                {group.entries.map((entry) => {
                  const selected = entry.id === active;
                  return (
                    <div
                      key={entry.id}
                      id={optionDomId(listId, entry.id)}
                      role="option"
                      aria-selected={selected}
                      aria-disabled={entry.disabled || undefined}
                      data-value={entry.id}
                      data-selected={selected || undefined}
                      data-disabled={entry.disabled || undefined}
                      data-slot={`${slot}-item`}
                      className={cn(
                        "relative flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none",
                        "data-selected:bg-accent data-selected:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-45",
                        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
                        optionClassName,
                      )}
                      // Keep focus (and the caret) where it is.
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseMove={() => {
                        if (!entry.disabled && !selected) onHover(entry.id);
                      }}
                      onClick={() => {
                        if (!entry.disabled) onChoose(entry.id);
                      }}
                    >
                      {entry.content}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Words of `query` all appear in `text`, ignoring case. */
export function matchesQuery(text: string, query: string) {
  const haystack = text.toLocaleLowerCase();
  return query
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}
