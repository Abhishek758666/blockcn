import { useEffect, useState, type KeyboardEvent } from "react";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { useMessages } from "../../../editor-core/i18n/context";
import { CALLOUT_COLORS } from "../../../editor-core/schema/callout";
import { EMOJI_ITEMS, filterEmoji, loadEmojiDataset, type EmojiItem } from "../../../lib/emoji";

export function CalloutView({ node, updateAttributes, editor }: NodeViewProps) {
  const messages = useMessages(editor);
  const emoji = typeof node.attrs.emoji === "string" ? node.attrs.emoji : "💡";
  const color = typeof node.attrs.color === "string" ? node.attrs.color : "yellow";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<readonly EmojiItem[]>(EMOJI_ITEMS);

  useEffect(() => {
    if (!open) return;
    let live = true;
    void loadEmojiDataset().then((next) => {
      if (live) setItems(next);
    });
    return () => {
      live = false;
    };
  }, [open]);

  const shown = filterEmoji(query, messages.emoji.names, items);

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

  return (
    <NodeViewWrapper className="callout" data-callout="" data-color={color}>
      <div className="callout-controls" contentEditable={false}>
        <details
          className="callout-emoji"
          onToggle={(event) => setOpen(event.currentTarget.open)}
        >
          <summary aria-label={messages.callout.emoji}>{emoji}</summary>
          <div className="callout-emoji-panel">
            <input
              type="search"
              className="callout-emoji-search"
              aria-label={messages.emoji.search}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {shown.length === 0 ? (
              <p className="callout-emoji-empty">{messages.emoji.noResults}</p>
            ) : (
              <div
                className="callout-emoji-grid"
                role="listbox"
                aria-label={messages.callout.emojiList}
                onKeyDown={onGridKeyDown}
              >
                {shown.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-label={messages.emoji.names[item.id] ?? item.label}
                    onClick={(event) => {
                      updateAttributes({ emoji: item.emoji });
                      event.currentTarget.closest("details")?.removeAttribute("open");
                      setOpen(false);
                    }}
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
        </details>
        <div className="callout-colors" role="group" aria-label={messages.callout.color}>
          {CALLOUT_COLORS.map((entry) => (
            <button
              key={entry}
              type="button"
              aria-label={messages.colors[entry] ?? entry}
              aria-pressed={entry === color}
              data-color={entry}
              onClick={() => updateAttributes({ color: entry })}
            />
          ))}
        </div>
      </div>
      <NodeViewContent className="callout-body" />
    </NodeViewWrapper>
  );
}
