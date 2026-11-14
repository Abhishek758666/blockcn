import { useState } from "react";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { useMessages } from "../../../editor-core/i18n/context";
import { CALLOUT_COLORS } from "../../../editor-core/schema/callout";
import { EmojiPanel } from "./EmojiPanel";

export function CalloutView({ node, updateAttributes, editor }: NodeViewProps) {
  const messages = useMessages(editor);
  const emoji = typeof node.attrs.emoji === "string" ? node.attrs.emoji : "💡";
  const color = typeof node.attrs.color === "string" ? node.attrs.color : "yellow";
  const [open, setOpen] = useState(false);

  return (
    <NodeViewWrapper className="callout" data-callout="" data-color={color}>
      <div className="callout-controls" contentEditable={false}>
        <details className="callout-emoji" onToggle={(event) => setOpen(event.currentTarget.open)}>
          <summary aria-label={messages.callout.emoji}>{emoji}</summary>
          {open ? <EmojiPanel editor={editor} onPick={(next) => updateAttributes({ emoji: next })} /> : null}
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
