import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, StickyNote } from "lucide-react";
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMessages } from "../../../components/editor/messagesContext";
import { CALLOUT_COLORS } from "../../../editor-core/schema/callout";
import {
  CALLOUT_ICONS,
  CALLOUT_TYPE_COLOR,
  CALLOUT_TYPES,
  type CalloutIcon,
  type CalloutType,
} from "../../../editor-core/schema/calloutTypes";
import { focusEditorOnClose } from "../useRovingToolbar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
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

export function CalloutView({ node, updateAttributes, editor }: NodeViewProps) {
  const messages = useMessages(editor);
  const emoji = typeof node.attrs.emoji === "string" ? node.attrs.emoji : "💡";
  const color = typeof node.attrs.color === "string" ? node.attrs.color : "yellow";
  const type = calloutType(node.attrs.type);
  const icon = CALLOUT_ICONS.find((entry) => entry === node.attrs.icon) ?? null;
  const Icon = icon ? ICONS[icon] : null;
  const [iconsOpen, setIconsOpen] = useState(false);
  const [colorsOpen, setColorsOpen] = useState(false);
  const [iconTab, setIconTab] = useState("presets");

  const chooseIcon = (value: string) => {
    const next = CALLOUT_ICONS.find((entry) => entry === value);
    if (!next) return;
    updateAttributes({ icon: next satisfies CalloutIcon, type: next, color: CALLOUT_TYPE_COLOR[next] });
  };

  return (
    <NodeViewWrapper className="callout" data-callout="" data-color={color} data-type={type === "custom" ? undefined : type}>
      <div className="callout-controls" contentEditable={false}>
        <DropdownMenu open={iconsOpen} onOpenChange={setIconsOpen} modal={false}>
          <DropdownMenuTrigger
            className="callout-icon-trigger"
            data-icon={icon ?? undefined}
            aria-label={messages.callout.icons}
            onMouseDown={(event) => event.preventDefault()}
          >
            {Icon ? <Icon className="size-4" /> : <span aria-hidden="true">{emoji}</span>}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="w-72"
            role="dialog"
            aria-orientation={undefined}
            aria-label={messages.callout.icons}
            onCloseAutoFocus={focusEditorOnClose(editor)}
          >
            <Tabs value={iconTab} onValueChange={setIconTab}>
              <TabsList className="w-full">
                <TabsTrigger value="presets" onClick={() => setIconTab("presets")}>
                  {messages.callout.presets}
                </TabsTrigger>
                <TabsTrigger value="emoji" onClick={() => setIconTab("emoji")}>
                  {messages.callout.emojiList}
                </TabsTrigger>
              </TabsList>
              <TabsContent value="presets">
                <div className="flex flex-col gap-0.5" role="listbox" aria-label={messages.callout.presets}>
                  {CALLOUT_ICONS.map((entry) => {
                    const Glyph = ICONS[entry];
                    return (
                      <button
                        key={entry}
                        type="button"
                        role="option"
                        aria-selected={icon === entry}
                        data-icon={entry}
                        className="callout-preset flex items-center gap-1.5 rounded-md px-1.5 py-1 text-start text-sm hover:bg-accent aria-selected:bg-accent"
                        onClick={() => {
                          chooseIcon(entry);
                          setIconsOpen(false);
                        }}
                      >
                        <Glyph className="size-3.5" />
                        {messages.callout.types[entry]}
                      </button>
                    );
                  })}
                </div>
              </TabsContent>
              <TabsContent value="emoji" onKeyDown={(event) => event.stopPropagation()}>
                <EmojiPanel
                  className="is-embedded"
                  editor={editor}
                  onPick={(next) => {
                    updateAttributes({ emoji: next, icon: null, type: "custom" });
                    setIconsOpen(false);
                  }}
                />
              </TabsContent>
            </Tabs>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <NodeViewContent className="callout-body" />
      <DropdownMenu open={colorsOpen} onOpenChange={setColorsOpen} modal={false}>
        <DropdownMenuTrigger
          className="callout-color-dot"
          data-color={color}
          contentEditable={false}
          aria-label={messages.callout.color}
          onMouseDown={(event) => event.preventDefault()}
        />
        <DropdownMenuContent align="end" aria-label={messages.callout.color} onCloseAutoFocus={focusEditorOnClose(editor)}>
          <DropdownMenuRadioGroup value={color} onValueChange={(next) => updateAttributes({ color: next })}>
            {CALLOUT_COLORS.map((entry) => (
              <DropdownMenuRadioItem key={entry} value={entry}>
                <span className="callout-swatch" data-color={entry} />
                {messages.colors[entry] ?? entry}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </NodeViewWrapper>
  );
}
