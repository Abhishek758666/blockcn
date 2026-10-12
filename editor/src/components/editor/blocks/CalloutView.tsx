import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { useMessages } from "../../../editor-core/i18n/context";
import { CALLOUT_COLORS } from "../../../editor-core/schema/callout";
import { EMOJI_ITEMS } from "../../../lib/emoji";

export function CalloutView({ node, updateAttributes, editor }: NodeViewProps) {
  const messages = useMessages(editor);
  const emoji = typeof node.attrs.emoji === "string" ? node.attrs.emoji : "💡";
  const color = typeof node.attrs.color === "string" ? node.attrs.color : "yellow";

  return (
    <NodeViewWrapper className="callout" data-callout="" data-color={color}>
      <div className="callout-controls" contentEditable={false}>
        <details className="callout-emoji">
          <summary aria-label={messages.callout.emoji}>{emoji}</summary>
          <div className="callout-emoji-grid" role="listbox" aria-label={messages.callout.emojiList}>
            {EMOJI_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-label={messages.emoji.names[item.id] ?? item.label}
                onClick={(event) => {
                  updateAttributes({ emoji: item.emoji });
                  event.currentTarget.closest("details")?.removeAttribute("open");
                }}
              >
                {item.emoji}
              </button>
            ))}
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
