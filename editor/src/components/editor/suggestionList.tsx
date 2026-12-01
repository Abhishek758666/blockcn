"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useState } from "react";
import type { Editor } from "@tiptap/core";
import { positionPopup as position, setPopupAria } from "../../editor-core/popup";
import { ReactRenderer } from "@tiptap/react";
import type { SuggestionProps, SuggestionKeyDownProps } from "@tiptap/suggestion";
import { getMessages } from "../../editor-core/i18n/I18n";
import { editorDirection } from "../../editor-core/direction";
import type { Messages } from "../../editor-core/i18n/messages";

interface SuggestionEntry {
  id: string;
  label: string;
  /** Palette name for a mention chip. Emoji rows leave this unset. */
  color?: string;
  /** A category label. Arrow keys skip it and Enter does not select it. */
  heading?: boolean;
  emoji?: string;
  skin?: boolean;
}

interface SuggestionListHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

interface ToneChoice {
  label: string;
  glyph: string;
}

interface ToneControl {
  label: string;
  selected: number;
  options: ToneChoice[];
  onSelect: (index: number) => void;
}

const SuggestionList = forwardRef<
  SuggestionListHandle,
  {
    items: SuggestionEntry[];
    command: (item: SuggestionEntry, tone: number) => void;
    /** A fetch for the current query is in flight: the rows on screen are the previous query's. */
    loading?: boolean;
    noResults: string;
    userData?: boolean;
    /** Accessible name of the listbox. */
    listLabel?: string;
    /** Gets combobox ARIA pointing at this list while it's open. */
    editor?: Editor;
    tones?: ToneControl;
    /** Paints a row. The emoji list uses this so a tone change updates the glyph. */
    paint?: (item: SuggestionEntry, tone: number) => string;
  }
>(function SuggestionList({ items, command, loading = false, noResults, userData, listLabel, editor, tones, paint }, ref) {
  const firstSelectable = () => {
    const index = items.findIndex((item) => !item.heading);
    return index < 0 ? 0 : index;
  };
  const [index, setIndex] = useState(firstSelectable);
  const [tone, setTone] = useState(tones?.selected ?? 0);
  const listId = useId();
  const optionId = (itemIndex: number) => `${listId}-option-${itemIndex}`;

  const step = (current: number, direction: 1 | -1) => {
    if (items.length === 0) return current;
    let next = current;
    for (let n = 0; n < items.length; n += 1) {
      next = (next + direction + items.length) % items.length;
      if (!items[next]?.heading) return next;
    }
    return current;
  };

  // The caret stays in the editor, which points at the highlighted option.
  useLayoutEffect(() => {
    if (!editor) return;
    const selectable = items.some((item) => !item.heading);
    if (!selectable) setPopupAria(editor, null);
    else setPopupAria(editor, { controls: listId, active: optionId(Math.min(index, items.length - 1)) });
  });
  useEffect(
    () => () => {
      if (editor) setPopupAria(editor, null);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [editor],
  );

  // Reset only when the rows change. `onUpdate` builds a new array on every update, including
  // when a collaborator's edit just moves the trigger, which used to send the highlight back
  // to the first row so Enter picked the wrong item. SlashMenu keys on ids the same way.
  const itemsKey = items.map((item) => `${item.heading ? "h" : "o"}:${item.id}`).join("\n");
  useEffect(() => {
    setIndex(firstSelectable());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey]);

  useImperativeHandle(ref, () => ({
    onKeyDown({ event }) {
      if (tones && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        const direction = event.key === "ArrowRight" ? 1 : -1;
        const next = (tone + direction + tones.options.length) % tones.options.length;
        setTone(next);
        tones.onSelect(next);
        return true;
      }
      const selectable = items.some((item) => !item.heading);
      if (!selectable) return false;
      if (event.key === "ArrowDown") {
        setIndex((current) => step(current, 1));
        return true;
      }
      if (event.key === "ArrowUp") {
        setIndex((current) => step(current, -1));
        return true;
      }
      if (event.key === "Enter") {
        // The rows belong to the previous query; picking one would replace the new query's range.
        if (loading) return true;
        const item = items[index];
        if (item && !item.heading) command(item, tone);
        return true;
      }
      return false;
    },
  }));

  const rows = items.map((item, itemIndex) =>
    item.heading ? (
      <div key={item.id} role="presentation" className="px-2 pt-2 text-xs opacity-70">
        {item.label}
      </div>
    ) : (
      <button
        key={item.id}
        id={optionId(itemIndex)}
        type="button"
        role="option"
        aria-selected={itemIndex === index}
        translate={userData ? "no" : undefined}
        className={itemIndex === index ? "is-selected" : undefined}
        onMouseDown={(event) => {
          event.preventDefault();
          command(item, tone);
        }}
      >
        {item.color ? (
          <span className="mention" data-color={item.color}>
            {paint ? paint(item, tone) : item.label}
          </span>
        ) : paint ? (
          paint(item, tone)
        ) : (
          item.label
        )}
      </button>
    ),
  );

  if (!items.some((item) => !item.heading)) {
    return <div className="suggestion-list">{noResults}</div>;
  }

  if (!tones) {
    return (
      <div
        className={items.some((item) => item.heading) ? "suggestion-list max-h-80 overflow-y-auto" : "suggestion-list"}
        role="listbox"
        id={listId}
        aria-label={listLabel}
      >
        {rows}
      </div>
    );
  }

  return (
    <div className="suggestion-list max-h-80 overflow-y-auto">
      <div role="radiogroup" aria-label={tones.label} className="flex gap-0.5 pb-1">
        {tones.options.map((option, optionIndex) => (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={optionIndex === tone}
            aria-label={option.label}
            className="size-6 rounded-sm text-sm"
            onMouseDown={(event) => {
              event.preventDefault();
              setTone(optionIndex);
              tones.onSelect(optionIndex);
            }}
          >
            {option.glyph}
          </button>
        ))}
      </div>
      <div role="listbox" id={listId} aria-label={listLabel}>
        {rows}
      </div>
    </div>
  );
});

/**
 * Popup renderer for @tiptap/suggestion. `label` is what the list shows;
 * `noResults` picks the empty-list text. Both get the editor's messages.
 */
export function suggestionRenderer<T extends SuggestionEntry>(
  label: (item: T, messages: Messages) => string,
  noResults: (messages: Messages) => string = (messages) => messages.mention.noResults,
  {
    userData = false,
    listLabel,
    color,
    tones,
    paint,
    glyph,
  }: {
    userData?: boolean;
    listLabel?: (messages: Messages) => string;
    color?: (item: T) => string;
    tones?: (messages: Messages) => ToneControl;
    paint?: (item: T, tone: number, messages: Messages) => string;
    glyph?: (item: T, tone: number) => string;
  } = {},
) {
  return () => {
    let component: ReactRenderer<SuggestionListHandle> | null = null;
    let anchor: HTMLElement | null = null;
    /** Rows on screen, so a loading update (no items yet) can keep them. */
    let shown = 0;
    let listed: ReturnType<typeof entries> = [];
    /** Tiptap's flag for the latest query, read when a key arrives (React props may not have committed yet). */
    let loadingNow = false;

    const entries = (props: SuggestionProps<T>) =>
      props.items.map((item) => ({
        id: item.id,
        label: label(item, getMessages(props.editor)),
        color: color?.(item),
        heading: item.heading,
        emoji: item.emoji,
        skin: item.skin,
        item,
      }));

    const listProps = (props: SuggestionProps<T>, current: ReturnType<typeof entries>, loading = false) => ({
      items: current,
      loading,
      noResults: noResults(getMessages(props.editor)),
      listLabel: listLabel?.(getMessages(props.editor)),
      userData,
      editor: props.editor,
      tones: tones?.(getMessages(props.editor)),
      paint: paint
        ? (entry: SuggestionEntry, tone: number) => {
            const match = current.find((item) => item.id === entry.id);
            return match ? paint(match.item, tone, getMessages(props.editor)) : entry.label;
          }
        : undefined,
      command: (entry: SuggestionEntry, tone: number) => {
        const match = current.find((item) => item.id === entry.id);
        if (!match || match.heading) return;
        const next = glyph ? glyph(match.item, tone) : match.item.emoji;
        props.command(next && match.item.emoji ? { ...match.item, emoji: next } : match.item);
      },
    });

    return {
      onStart: (props: SuggestionProps<T>) => {
        anchor = document.createElement("div");
        anchor.className = "suggestion-anchor";
        anchor.dir = editorDirection(props.editor);
        document.body.appendChild(anchor);
        listed = entries(props);
        shown = listed.length;
        loadingNow = false;
        component = new ReactRenderer(SuggestionList, {
          editor: props.editor,
          props: listProps(props, listed),
        });
        anchor.appendChild(component.element);
        const rect = props.clientRect?.();
        if (rect) position(anchor, rect);
      },
      onUpdate: (props: SuggestionProps<T>) => {
        const rect = props.clientRect?.();
        if (rect && anchor) position(anchor, rect);
        // @tiptap/suggestion sends `loading: true` with no items before every async fetch, then
        // the latest query's results (older requests are aborted). Keep the rows on screen
        // meanwhile, or each update (a collaborator's edit moving the "@") flashes "No matches"
        // and sends the highlight back to the first row. Enter waits for the results.
        const loading = Boolean((props as SuggestionProps<T> & { loading?: boolean }).loading);
        loadingNow = loading;
        if (loading && shown > 0) {
          component?.updateProps(listProps(props, listed, true));
          return;
        }
        listed = entries(props);
        shown = listed.length;
        component?.updateProps(listProps(props, listed, loading));
      },
      onKeyDown: (props: SuggestionKeyDownProps) => {
        // The rows on screen are the previous query's while the new one loads: Enter waits.
        if (loadingNow && shown > 0 && props.event.key === "Enter") return true;
        return component?.ref?.onKeyDown(props) ?? false;
      },
      onExit: () => {
        component?.destroy();
        anchor?.remove();
        component = null;
        anchor = null;
        loadingNow = false;
      },
    };
  };
}
