"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import type { Editor } from "@tiptap/core";
import { useMessages } from "../../../components/editor/messagesContext";
import {
  EMOJI_CATEGORIES,
  EMOJI_ITEMS,
  applySkinTone,
  emojiSettings,
  filterEmoji,
  loadEmojiDataset,
  recentEmoji,
  rememberEmoji,
  setSkinTone,
  skinTone,
  type EmojiCategory,
  type EmojiItem,
} from "../../../lib/emoji";

const TONE_IDS = ["default", "light", "mediumLight", "medium", "mediumDark", "dark"] as const;

export function EmojiPanel({ editor, onPick, className = "" }: { editor: Editor; onPick: (emoji: string) => void; className?: string }) {
  const messages = useMessages(editor);
  const settings = emojiSettings(editor);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<readonly EmojiItem[]>(EMOJI_ITEMS);
  const [tone, setTone] = useState(() => skinTone());
  const [category, setCategory] = useState<EmojiCategory | "all">("all");

  useEffect(() => {
    let live = true;
    void loadEmojiDataset(settings.data).then((next) => {
      if (live) setItems(next);
    });
    return () => {
      live = false;
    };
  }, [settings.data]);

  const names = messages.emoji.names;
  const searched = filterEmoji(query, names, items).filter((item) => !item.heading);
  const recent = settings.recent ? recentItems(items, tone) : [];
  const shown = query.trim()
    ? searched
    : category === "recent"
      ? recent
      : category === "all"
        ? searched
        : searched.filter((item) => item.category === category);
  const groups = EMOJI_CATEGORIES.filter((entry) => items.some((item) => item.category === entry));

  const chooseTone = (next: number) => {
    setSkinTone(next);
    setTone(next);
  };

  const pick = (item: EmojiItem) => {
    const glyph = applySkinTone(item.emoji, tone, item.skin);
    if (settings.recent) rememberEmoji(glyph);
    onPick(glyph);
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...event.currentTarget.querySelectorAll("button")];
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0) return;
    const rtl = event.currentTarget.closest("[dir='rtl']") != null;
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    const delta =
      event.key === forward ? 1 : event.key === back ? -1 : event.key === "ArrowDown" ? 8 : event.key === "ArrowUp" ? -8 : 0;
    if (!delta) return;
    event.preventDefault();
    buttons[(current + delta + buttons.length) % buttons.length]?.focus();
  };

  const onTabsKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]")];
    const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0) return;
    const rtl = event.currentTarget.closest("[dir='rtl']") != null;
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    const delta = event.key === forward ? 1 : event.key === back ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = tabs[(current + delta + tabs.length) % tabs.length];
    next?.focus();
    next?.click();
  };

  return (
    <div className={`callout-emoji-panel ${className}`.trim()}>
      <input
        type="search"
        className="callout-emoji-search"
        aria-label={messages.emoji.search}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div role="radiogroup" aria-label={messages.emoji.skinTone} className="flex gap-0.5">
        {TONE_IDS.map((id, index) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={index === tone}
            aria-label={messages.emoji.skinTones[id]}
            className="size-6 rounded-sm text-sm"
            onClick={() => chooseTone(index)}
          >
            {applySkinTone("👋", index, true)}
          </button>
        ))}
      </div>
      {groups.length > 0 ? (
        <div role="tablist" aria-label={messages.emoji.categories} className="flex flex-wrap gap-0.5" onKeyDown={onTabsKeyDown}>
          <CategoryTab id="all" label={messages.emoji.all} selected={category === "all"} onSelect={() => setCategory("all")} />
          {settings.recent ? (
            <CategoryTab
              id="recent"
              label={messages.emoji.recent}
              selected={category === "recent"}
              onSelect={() => setCategory("recent")}
            />
          ) : null}
          {groups.map((entry) => (
            <CategoryTab
              key={entry}
              id={entry}
              label={messages.emoji.groups[entry] ?? entry}
              selected={category === entry}
              onSelect={() => setCategory(entry)}
            />
          ))}
        </div>
      ) : null}
      {shown.length === 0 ? (
        <p className="callout-emoji-empty">{messages.emoji.noResults}</p>
      ) : (
        <div className="callout-emoji-grid" role="listbox" aria-label={messages.callout.emojiList} onKeyDown={onGridKeyDown}>
          {shown.map((item) => (
            <button
              key={`${item.id}-${item.emoji}`}
              type="button"
              role="option"
              aria-label={names[item.id] ?? item.label}
              onClick={(event) => {
                pick(item);
                event.currentTarget.closest("details")?.removeAttribute("open");
              }}
            >
              {applySkinTone(item.emoji, tone, item.skin)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function CategoryTab({
  id,
  label,
  selected,
  onSelect,
}: {
  id: string;
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      id={`emoji-category-${id}`}
      aria-selected={selected}
      tabIndex={selected ? 0 : -1}
      className="rounded-sm px-1 text-xs"
      onClick={onSelect}
    >
      {label}
    </button>
  );
}

function recentItems(items: readonly EmojiItem[], tone: number): EmojiItem[] {
  return recentEmoji().flatMap((glyph) => {
    const found = items.find((item) => item.emoji === glyph || applySkinTone(item.emoji, tone, item.skin) === glyph);
    return found ? [{ ...found, emoji: glyph, skin: false }] : [];
  });
}
