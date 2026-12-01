/* oxlint-disable react/only-export-components -- compound component parts */
import { Fragment, useEffect, useRef, useState, type ComponentProps, type MouseEvent, type ReactElement } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import type { LucideIcon } from "lucide-react";
import { BlockIconView } from "./coreIcons";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Italic,
  Link2,
  RemoveFormatting,
  Sparkles,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
} from "lucide-react";
import { Toggle, toggleVariants } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Separator as SeparatorRoot } from "@/components/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { normalizeLinkHref } from "../../lib/mediaUrl";
import { hasExtension, hasMark } from "../../editor-core/schema/coreAvailability";
import { useEditorContext } from "../../components/editor/editorContext";
import { useMessages } from "../../components/editor/messagesContext";
import { ColorPicker, HighlightPicker } from "./formattingSwatches";
import { CommentButton } from "./formattingComment";
import type { TextDirection } from "../../editor-core/direction";
import { useDirection } from "./useDirection";
import { getTopLevelBlockAt } from "../../editor-core/commands/blockCommands";
import { DEFAULT_SHORTCUTS, formatShortcut, type BlockcnCommandId } from "../../editor-core/commands/shortcuts";
import { defaultSideMenuItems } from "./sideMenuItems";
import { cn } from "@/lib/utils";
import { returnFocusToEditor, triggerAs } from "./primitives";

type TextAlign = "start" | "center" | "end" | "left" | "right" | "justify";

/** One slot in `items` / `filter`. `separator` is a divider, not a control. */
export type ToolbarItemId =
  | "askAI"
  | "bold"
  | "italic"
  | "underline"
  | "strike"
  | "code"
  | "subscript"
  | "superscript"
  | "clear"
  | "alignStart"
  | "alignCenter"
  | "alignEnd"
  | "color"
  | "highlight"
  | "link"
  | "turnInto"
  | "comment"
  | "separator";

/** Default row. Turn into is opt-in via `items`. */
export const DEFAULT_TOOLBAR_ITEMS: readonly ToolbarItemId[] = [
  "askAI",
  "separator",
  "bold",
  "italic",
  "underline",
  "strike",
  "code",
  "subscript",
  "superscript",
  "clear",
  "separator",
  "alignStart",
  "alignCenter",
  "alignEnd",
  "separator",
  "color",
  "separator",
  "highlight",
  "separator",
  "link",
  "separator",
  "comment",
];

function keepSelection(event: MouseEvent) {
  event.preventDefault();
}

/** Label (and shortcut, when the command has one) for an icon-only toolbar button. */
function IconTooltip({ label, shortcut, children }: { label: string; shortcut?: string; children: ReactElement }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger {...triggerAs(children)} />
        <TooltipContent side="top">
          {label}
          {shortcut ? (
            <kbd data-slot="kbd" className="font-sans text-[0.65rem] tracking-tight opacity-80">
              {shortcut}
            </kbd>
          ) : null}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** start/end, resolving physical left/right for the direction. No alignment is "start". */
function logicalAlign(value: unknown, dir: TextDirection): TextAlign {
  if (value === "left") return dir === "rtl" ? "end" : "start";
  if (value === "right") return dir === "rtl" ? "start" : "end";
  if (value === "center" || value === "end" || value === "justify") return value;
  return "start";
}

function controlAvailable(editor: Editor, id: ToolbarItemId, onAskAI?: () => void): boolean {
  if (id === "separator") return true;
  if (id === "askAI") return Boolean(onAskAI);
  if (id === "subscript" || id === "superscript" || id === "bold" || id === "italic" || id === "underline" || id === "strike" || id === "code") {
    return hasMark(editor, id);
  }
  if (id === "highlight") return hasMark(editor, "highlight");
  if (id === "alignStart" || id === "alignCenter" || id === "alignEnd") return hasExtension(editor, "textAlign");
  if (id === "color") return hasExtension(editor, "color");
  if (id === "comment") return hasMark(editor, "comment");
  return true;
}

function collapseSeparators(ids: readonly ToolbarItemId[]): ToolbarItemId[] {
  const out: ToolbarItemId[] = [];
  for (const id of ids) {
    if (id === "separator" && (out.length === 0 || out.at(-1) === "separator")) continue;
    out.push(id);
  }
  if (out.at(-1) === "separator") out.pop();
  return out;
}

export function resolveToolbarItems(
  editor: Editor,
  options: { items?: readonly ToolbarItemId[]; filter?: (id: ToolbarItemId) => boolean; onAskAI?: () => void },
): ToolbarItemId[] {
  const source = options.items ?? DEFAULT_TOOLBAR_ITEMS;
  const filter = options.filter;
  const filtered = filter ? source.filter((id) => filter(id)) : source;
  return collapseSeparators(filtered.filter((id) => controlAvailable(editor, id, options.onAskAI)));
}

export function MarkToggle({
  mark,
  icon: Icon,
  label,
  shortcut,
}: {
  mark: string;
  icon: LucideIcon;
  label: string;
  /** Shown as the button title, for example "Mod-B". */
  shortcut?: string;
}) {
  const editor = useEditorContext();
  const available = hasMark(editor, mark);
  const pressed = useEditorState({
    editor,
    selector: ({ editor: current }) => available && current.isActive(mark),
  });
  if (!available) return null;
  return (
    <IconTooltip label={label} shortcut={shortcut}>
      <Toggle
        size="sm"
        pressed={pressed}
        aria-label={label}
        onMouseDown={keepSelection}
        onPressedChange={() => editor.chain().focus().toggleMark(mark).run()}
      >
        <Icon className="size-4" />
      </Toggle>
    </IconTooltip>
  );
}

/**
 * Text alignment button. `start` and `end` follow the reading direction (and
 * their default icons flip in RTL); `start` clears the alignment, since that
 * is what an unaligned block does.
 */
export function AlignToggle({
  align,
  icon,
  label,
}: {
  align: TextAlign;
  /** Defaults to the icon for that side in the current direction. */
  icon?: LucideIcon;
  label: string;
}) {
  const editor = useEditorContext();
  const dir = useDirection(editor);
  const available = hasExtension(editor, "textAlign");
  const pressed = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      logicalAlign(current.state.selection.$from.parent.attrs.textAlign, dir) === logicalAlign(align, dir),
  });
  const applicable = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current.can().setTextAlign("center") || current.can().setTextAlign("end") || current.can().unsetTextAlign(),
  });
  const Icon =
    icon ??
    (align === "center"
      ? AlignCenter
      : (logicalAlign(align, dir) === "start") === (dir === "ltr")
        ? AlignLeft
        : AlignRight);
  if (!available) return null;
  return (
    <IconTooltip label={label}>
      <Toggle
        size="sm"
        pressed={pressed}
        disabled={!applicable}
        aria-label={label}
        onMouseDown={keepSelection}
        onPressedChange={() =>
          align === "start"
            ? editor.chain().focus().unsetTextAlign().run()
            : editor.chain().focus().setTextAlign(align).run()
        }
      >
        <Icon className="size-4" />
      </Toggle>
    </IconTooltip>
  );
}

export function LinkPopover() {
  const editor = useEditorContext();
  const messages = useMessages(editor).toolbar;
  const link = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      active: current.isActive("link"),
      href: (current.getAttributes("link").href as string | undefined) ?? "",
    }),
  });
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const linkRequest = useEditorState({
    editor,
    selector: ({ editor: current }) => current.storage.editorCommands?.linkPopover ?? 0,
  });
  const seenLink = useRef(linkRequest);

  useEffect(() => {
    if (linkRequest === seenLink.current) return;
    seenLink.current = linkRequest;
    setDraft(link.href);
    setOpen(true);
  }, [linkRequest, link.href]);

  const applyLink = () => {
    const next = normalizeLinkHref(draft);
    if (next) {
      editor.chain().focus().extendMarkRange("link").setLink({ href: next }).run();
    } else {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    }
    setDraft("");
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDraft(link.href);
      }}
    >
      <IconTooltip label={messages.link}>
        <PopoverTrigger
          className={toggleVariants({ size: "sm" })}
          aria-pressed={link.active}
          aria-label={messages.link}
        >
          <Link2 className="size-4" />
        </PopoverTrigger>
      </IconTooltip>
      <PopoverContent className="w-72" align="start" {...returnFocusToEditor(editor)}>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{messages.link}</p>
          <Input
            autoFocus
            placeholder={messages.linkPlaceholder}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyLink();
              }
            }}
          />
          <Button size="sm" onClick={applyLink}>
            {draft.trim() ? messages.applyLink : messages.removeLink}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ClearFormatting() {
  const editor = useEditorContext();
  const messages = useMessages(editor).toolbar;
  return (
    <IconTooltip label={messages.clearFormatting}>
      <Button
        variant="ghost"
        size="sm"
        className="size-8 px-0"
        aria-label={messages.clearFormatting}
        onMouseDown={keepSelection}
        onClick={() => editor.chain().focus().unsetAllMarks().run()}
      >
        <RemoveFormatting className="size-4" />
      </Button>
    </IconTooltip>
  );
}

export function AskAIButton({ onAskAI }: { onAskAI: () => void }) {
  const editor = useEditorContext();
  const label = useMessages(editor).toolbar.askAI;
  // A click on the bubble menu otherwise drops the caret at the end of the
  // document, and Ask AI then previews and inserts there.
  const saved = useRef<{ from: number; to: number } | null>(null);
  return (
    <Toggle
      size="sm"
      pressed={false}
      aria-label={label}
      onMouseDown={(event) => {
        saved.current = { from: editor.state.selection.from, to: editor.state.selection.to };
        keepSelection(event);
      }}
      onPressedChange={() => {
        const range = saved.current;
        if (range) {
          const { from, to } = editor.state.selection;
          if (from !== range.from || to !== range.to) editor.commands.setTextSelection(range);
        }
        onAskAI();
      }}
    >
      <Sparkles className="size-4 text-primary" />
      {label}
    </Toggle>
  );
}

export function ToolbarSeparator({
  className,
  orientation = "vertical",
  ...props
}: ComponentProps<typeof SeparatorRoot>) {
  return <SeparatorRoot orientation={orientation} className={cn("mx-0.5 h-5", className)} {...props} />;
}

/** A toolbar button that looks and behaves like the built-in ones, including roving focus. */
export function ToolbarButton({
  icon: Icon,
  label,
  isActive = false,
  onClick,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  isActive?: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <IconTooltip label={label}>
      <Toggle
        size="sm"
        pressed={isActive}
        disabled={disabled}
        aria-label={label}
        onMouseDown={keepSelection}
        onPressedChange={() => onClick()}
      >
        <Icon className="size-4" />
      </Toggle>
    </IconTooltip>
  );
}

function useToolbarLabel(name: "bold" | "italic" | "underline" | "strike" | "code" | "subscript" | "superscript") {
  return useMessages(useEditorContext()).toolbar[name];
}

function useShortcutLabel(id: BlockcnCommandId): string | undefined {
  const editor = useEditorContext();
  const binding = editor.storage.editorCommands?.shortcuts?.[id] ?? DEFAULT_SHORTCUTS[id];
  const text = formatShortcut(binding);
  return text || undefined;
}

export function BoldButton() {
  return <MarkToggle mark="bold" icon={Bold} label={useToolbarLabel("bold")} shortcut={useShortcutLabel("bold")} />;
}
export function ItalicButton() {
  return <MarkToggle mark="italic" icon={Italic} label={useToolbarLabel("italic")} shortcut={useShortcutLabel("italic")} />;
}
export function UnderlineButton() {
  return <MarkToggle mark="underline" icon={Underline} label={useToolbarLabel("underline")} shortcut={useShortcutLabel("underline")} />;
}
export function StrikeButton() {
  return <MarkToggle mark="strike" icon={Strikethrough} label={useToolbarLabel("strike")} />;
}
export function CodeButton() {
  return <MarkToggle mark="code" icon={Code} label={useToolbarLabel("code")} />;
}
export function SubscriptButton() {
  return <MarkToggle mark="subscript" icon={Subscript} label={useToolbarLabel("subscript")} />;
}
export function SuperscriptButton() {
  return <MarkToggle mark="superscript" icon={Superscript} label={useToolbarLabel("superscript")} />;
}

function AlignButton({ align }: { align: "start" | "center" | "end" }) {
  const messages = useMessages(useEditorContext()).toolbar;
  const label = align === "start" ? messages.alignStart : align === "center" ? messages.alignCenter : messages.alignEnd;
  return <AlignToggle align={align} label={label} />;
}

export function TurnIntoButton() {
  const editor = useEditorContext();
  const messages = useMessages(editor);
  const snapshot = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      let block = null;
      try {
        block = getTopLevelBlockAt(current.view, current.state.selection.from);
      } catch {
        block = null;
      }
      return { block, extra: current.storage.editorCommands?.turnInto ?? [] };
    },
  });
  const block = snapshot.block;
  const group = defaultSideMenuItems({ turnInto: snapshot.extra }).find((item) => item.id === "turn-into");
  const entries = (group?.items ?? []).filter((item) => (block ? (item.when?.(editor, block) ?? true) : false));
  // Closed here, not by focus leaving: Base UI popovers stay open when focus moves to the editor.
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={toggleVariants({ size: "sm" })} aria-label={messages.turnInto.title}>
        {messages.turnInto.title}
      </PopoverTrigger>
      <PopoverContent
        className="flex w-48 flex-col p-1"
        align="start"
        aria-label={messages.turnInto.title}
        {...returnFocusToEditor(editor)}
      >
        {entries.map((item) => (
            <Button
              key={item.id}
              variant="ghost"
              size="sm"
              className="justify-start"
              onMouseDown={keepSelection}
              onClick={() => {
                setOpen(false);
                if (block) item.onSelect?.(editor, block);
              }}
            >
              <BlockIconView icon={item.icon} className="size-4" />
              {item.localize?.(messages) ?? item.label}
            </Button>
          ))}
      </PopoverContent>
    </Popover>
  );
}

function ToolbarControl({ id, onAskAI }: { id: ToolbarItemId; onAskAI?: () => void }) {
  if (id === "separator") return <ToolbarSeparator />;
  if (id === "askAI") return onAskAI ? <AskAIButton onAskAI={onAskAI} /> : null;
  if (id === "bold") return <BoldButton />;
  if (id === "italic") return <ItalicButton />;
  if (id === "underline") return <UnderlineButton />;
  if (id === "strike") return <StrikeButton />;
  if (id === "code") return <CodeButton />;
  if (id === "subscript") return <SubscriptButton />;
  if (id === "superscript") return <SuperscriptButton />;
  if (id === "clear") return <ClearFormatting />;
  if (id === "alignStart") return <AlignButton align="start" />;
  if (id === "alignCenter") return <AlignButton align="center" />;
  if (id === "alignEnd") return <AlignButton align="end" />;
  if (id === "color") return <ColorPicker />;
  if (id === "highlight") return <HighlightPicker />;
  if (id === "link") return <LinkPopover />;
  if (id === "comment") return <CommentButton />;
  return <TurnIntoButton />;
}

export function ToolbarItems({
  items,
  filter,
  onAskAI,
}: {
  items?: readonly ToolbarItemId[];
  filter?: (id: ToolbarItemId) => boolean;
  onAskAI?: () => void;
}) {
  const editor = useEditorContext();
  const ids = resolveToolbarItems(editor, { items, filter, onAskAI });
  return ids.map((id, index) => (
    <Fragment key={`${id}-${index}`}>
      <ToolbarControl id={id} onAskAI={onAskAI} />
    </Fragment>
  ));
}
