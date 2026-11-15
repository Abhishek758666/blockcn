import { useState } from "react";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, StickyNote } from "lucide-react";
import { useMessages } from "../../../components/editor/messagesContext";
import { CALLOUT_COLORS } from "../../../editor-core/schema/callout";
import {
  CALLOUT_ICONS,
  CALLOUT_TYPE_COLOR,
  CALLOUT_TYPES,
  type CalloutIcon,
  type CalloutType,
} from "../../../editor-core/schema/calloutTypes";
import { EmojiPanel } from "./EmojiPanel";

const ICONS = {
  info: Info,
  warning: AlertTriangle,
  success: CheckCircle2,
  danger: AlertOctagon,
  note: StickyNote,
} as const;

function calloutType(value: unknown): CalloutType {
  return CALLOUT_TYPES.find((entry) => entry === value) ?? "custom";
}

export function CalloutView({ node, updateAttributes, editor, selected }: NodeViewProps) {
  const messages = useMessages(editor);
  const emoji = typeof node.attrs.emoji === "string" ? node.attrs.emoji : "💡";
  const color = typeof node.attrs.color === "string" ? node.attrs.color : "yellow";
  const type = calloutType(node.attrs.type);
  const icon = CALLOUT_ICONS.find((entry) => entry === node.attrs.icon) ?? null;
  const [open, setOpen] = useState(false);
  const Icon = icon ? ICONS[icon] : null;

  const chooseType = (next: CalloutType) => {
    if (next === "custom") {
      updateAttributes({ type: "custom", icon: null });
      return;
    }
    updateAttributes({ type: next, icon: next, color: CALLOUT_TYPE_COLOR[next] });
  };

  return (
    <NodeViewWrapper className="callout" data-callout="" data-color={color} data-type={type === "custom" ? undefined : type}>
      <div className="callout-controls" contentEditable={false}>
        <details className="callout-emoji" onToggle={(event) => setOpen(event.currentTarget.open)}>
          <summary aria-label={messages.callout.emoji}>{Icon ? <Icon className="size-4" /> : emoji}</summary>
          {open ? (
            <EmojiPanel
              editor={editor}
              onPick={(next) => updateAttributes({ emoji: next, icon: null, type: type === "custom" ? type : "custom" })}
            />
          ) : null}
        </details>
        {selected ? (
          <>
            <select
              className="callout-type"
              aria-label={messages.callout.type}
              value={type}
              onChange={(event) => chooseType(calloutType(event.target.value))}
            >
              {CALLOUT_TYPES.map((entry) => (
                <option key={entry} value={entry}>
                  {messages.callout.types[entry]}
                </option>
              ))}
            </select>
            <div className="callout-icons" role="group" aria-label={messages.callout.icons}>
              {CALLOUT_ICONS.map((entry) => {
                const Glyph = ICONS[entry];
                return (
                  <button
                    key={entry}
                    type="button"
                    aria-label={messages.callout.iconLabels[entry]}
                    aria-pressed={icon === entry}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => updateAttributes({ icon: entry satisfies CalloutIcon, type: entry, color: CALLOUT_TYPE_COLOR[entry] })}
                  >
                    <Glyph className="size-3.5" />
                  </button>
                );
              })}
            </div>
          </>
        ) : null}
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
