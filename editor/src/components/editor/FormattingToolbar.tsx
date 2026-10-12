/* oxlint-disable react/only-export-components -- compound component */
import { useEffect, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import type { LucideIcon } from "lucide-react";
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
  Highlighter,
  Palette,
} from "lucide-react";
import { Toggle, toggleVariants } from "@/components/editor/ui/toggle";
import { Separator as SeparatorRoot } from "@/components/editor/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/editor/ui/popover";
import { Input } from "@/components/editor/ui/input";
import { Button } from "@/components/editor/ui/button";
import { normalizeLinkHref } from "@/lib/mediaUrl";
import {
  HIGHLIGHT_PALETTE,
  TEXT_PALETTE,
  type ColorSwatch,
} from "@/lib/colorPalette";
import { shouldShowTextToolbar } from "@/editor-core/schema/blockcnNode";
import { EditorContext, useEditorContext } from "@/editor-core/context";
import { useMessages } from "@/editor-core/i18n/context";
import { popupSize } from "@/editor-core/popup";
import { focusEditorOnClose, useRovingToolbar } from "@/components/editor/useRovingToolbar";
import { useDirection, type TextDirection } from "@/editor-core/direction";
import { cn } from "@/lib/utils";

type TextAlign = "start" | "center" | "end" | "left" | "right" | "justify";

/** start/end, resolving physical left/right for the direction. No alignment is "start". */
function logicalAlign(value: unknown, dir: TextDirection): TextAlign {
  if (value === "left") return dir === "rtl" ? "end" : "start";
  if (value === "right") return dir === "rtl" ? "start" : "end";
  if (value === "center" || value === "end" || value === "justify") return value;
  return "start";
}

function storedColor(value: string | null | undefined): string | null {
  return value ? value : null;
}

function hexForInput(value: string | null, colors: readonly ColorSwatch[], fallback: string): string {
  if (value && /^#[0-9a-fA-F]{6}$/.test(value)) return value;
  const match = colors.find((swatch) => swatch.value != null && swatch.value === value);
  return match?.export ?? fallback;
}

function SwatchGrid({
  colors,
  active,
  onSelect,
}: {
  colors: readonly ColorSwatch[];
  active: string | null;
  onSelect: (swatch: ColorSwatch) => void;
}) {
  const messages = useMessages(useEditorContext());
  return (
    <div className="grid grid-cols-5 gap-2">
      {colors.map((swatch) => {
        const selected = swatch.value === active;
        const preview = swatch.preview ?? swatch.value;
        const name = (swatch.id && messages.colors[swatch.id]) || swatch.name;
        return (
          <button
            key={swatch.name}
            type="button"
            aria-label={name}
            aria-pressed={selected}
            title={name}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSelect(swatch)}
            className={cn(
              "h-6 w-6 rounded-full border border-border transition hover:scale-110",
              selected && "ring-2 ring-ring ring-offset-2 ring-offset-popover",
              preview == null &&
                "bg-[linear-gradient(to_bottom_right,transparent_46%,var(--border)_46%,var(--border)_54%,transparent_54%)]",
            )}
            style={preview != null ? { backgroundColor: preview } : undefined}
          />
        );
      })}
    </div>
  );
}

interface FormattingToolbarProps {
  /** Overrides the editor from context. */
  editor?: Editor;
  /** Renders the "Ask AI" button when provided — omit if ai-menu isn't installed. Ignored when `children` is set. */
  onAskAI?: () => void;
  /** Replaces the default visibility check. */
  shouldShow?: ComponentProps<typeof BubbleMenu>["shouldShow"];
  /** Replaces the default controls. */
  children?: ReactNode;
  className?: string;
}

function keepSelection(event: MouseEvent) {
  event.preventDefault();
}

function FormattingToolbarRoot({
  editor: editorProp,
  shouldShow,
  className,
  children,
}: Omit<FormattingToolbarProps, "onAskAI">) {
  const editor = useEditorContext(editorProp);
  const label = useMessages(editor).toolbar.label;
  const roving = useRovingToolbar(editor);
  return (
    <EditorContext.Provider value={{ editor }}>
      <BubbleMenu
        editor={editor}
        options={{ placement: "top", shift: { padding: 8 }, size: popupSize }}
        shouldShow={shouldShow ?? shouldShowTextToolbar}
        className={cn(
          // On a narrow screen the row scrolls sideways instead of overflowing.
          "max-w-[calc(100vw-16px)] overflow-x-auto rounded-lg border border-border bg-popover p-1 shadow-md",
          className,
        )}
      >
        {/* React handlers on our own element: BubbleMenu re-wraps native events. */}
        <div
          role="toolbar"
          aria-label={label}
          aria-orientation="horizontal"
          ref={roving.ref}
          onKeyDown={roving.onKeyDown}
          onFocus={roving.onFocus}
          className="flex items-center gap-0.5 [&>*]:shrink-0"
        >
          {children}
        </div>
      </BubbleMenu>
    </EditorContext.Provider>
  );
}

function MarkToggle({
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
  const pressed = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isActive(mark),
  });
  return (
    <Toggle
      size="sm"
      pressed={pressed}
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : undefined}
      onMouseDown={keepSelection}
      onPressedChange={() => editor.chain().focus().toggleMark(mark).run()}
    >
      <Icon className="size-4" />
    </Toggle>
  );
}

/**
 * Text alignment button. `start` and `end` follow the reading direction (and
 * their default icons flip in RTL); `start` clears the alignment, since that
 * is what an unaligned block does.
 */
function AlignToggle({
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
  const pressed = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      logicalAlign(current.state.selection.$from.parent.attrs.textAlign, dir) === logicalAlign(align, dir),
  });
  const Icon =
    icon ??
    (align === "center"
      ? AlignCenter
      : (logicalAlign(align, dir) === "start") === (dir === "ltr")
        ? AlignLeft
        : AlignRight);
  return (
    <Toggle
      size="sm"
      pressed={pressed}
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
  );
}

function ColorPicker({ colors = TEXT_PALETTE }: { colors?: readonly ColorSwatch[] }) {
  const editor = useEditorContext();
  const messages = useMessages(editor).toolbar;
  const color = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const value = current.getAttributes("textStyle").color;
      return storedColor(typeof value === "string" ? value : null);
    },
  });
  const apply = (swatch: ColorSwatch) => {
    if (swatch.value == null) {
      editor.chain().focus().unsetColor().run();
      return;
    }
    editor.chain().focus().setColor(swatch.value).run();
  };
  return (
    <Popover>
      <PopoverTrigger
        className={toggleVariants({ size: "sm" })}
        aria-label={messages.textColor}
        aria-pressed={!!color}
      >
        <Palette className="size-4" />
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" onCloseAutoFocus={focusEditorOnClose(editor)}>
        <div className="space-y-3">
          <SwatchGrid colors={colors} active={color} onSelect={apply} />
          <SeparatorRoot />
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">{messages.custom}</span>
            <input
              type="color"
              aria-label={messages.customTextColor}
              value={hexForInput(color, colors, "#000000")}
              className="h-8 w-12 cursor-pointer rounded border bg-transparent p-0"
              onChange={(event) => editor.chain().focus().setColor(event.target.value).run()}
              onMouseDown={(event) => event.preventDefault()}
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => editor.chain().focus().unsetColor().run()}
          >
            {messages.clearColor}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function HighlightPicker({ colors = HIGHLIGHT_PALETTE }: { colors?: readonly ColorSwatch[] }) {
  const editor = useEditorContext();
  const messages = useMessages(editor).toolbar;
  const highlight = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      if (!current.isActive("highlight")) return null;
      const value = current.getAttributes("highlight").color;
      return storedColor(typeof value === "string" ? value : null);
    },
  });
  const apply = (swatch: ColorSwatch) => {
    if (swatch.value == null) {
      editor.chain().focus().unsetHighlight().run();
      return;
    }
    editor.chain().focus().setHighlight({ color: swatch.value }).run();
  };
  return (
    <Popover>
      <PopoverTrigger
        className={toggleVariants({ size: "sm" })}
        aria-label={messages.highlight}
        aria-pressed={highlight !== null}
        onMouseDown={(event) => event.preventDefault()}
      >
        <Highlighter className="size-4" />
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" onCloseAutoFocus={focusEditorOnClose(editor)}>
        <div className="space-y-3">
          <SwatchGrid colors={colors} active={highlight} onSelect={apply} />
          <SeparatorRoot />
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">{messages.custom}</span>
            <input
              type="color"
              aria-label={messages.customHighlightColor}
              value={hexForInput(highlight, colors, "#ffff00")}
              className="h-8 w-12 cursor-pointer rounded border bg-transparent p-0"
              onMouseDown={(event) => event.preventDefault()}
              onChange={(event) =>
                editor.chain().focus().setHighlight({ color: event.target.value }).run()
              }
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => editor.chain().focus().unsetHighlight().run()}
          >
            {messages.clearHighlight}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function LinkPopover() {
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
      <PopoverTrigger
        className={toggleVariants({ size: "sm" })}
        aria-pressed={link.active}
        aria-label={messages.link}
      >
        <Link2 className="size-4" />
      </PopoverTrigger>
      <PopoverContent className="w-72" align="start" onCloseAutoFocus={focusEditorOnClose(editor)}>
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
  );
}

function AskAIButton({ onAskAI }: { onAskAI: () => void }) {
  const label = useMessages(useEditorContext()).toolbar.askAI;
  return (
    <Toggle size="sm" pressed={false} aria-label={label} onPressedChange={onAskAI}>
      <Sparkles className="size-4 text-primary" />
      {label}
    </Toggle>
  );
}

function ToolbarSeparator({
  className,
  orientation = "vertical",
  ...props
}: ComponentProps<typeof SeparatorRoot>) {
  return (
    <SeparatorRoot
      orientation={orientation}
      className={cn("mx-0.5 h-5", className)}
      {...props}
    />
  );
}

function DefaultFormattingControls({ onAskAI }: { onAskAI?: () => void }) {
  const messages = useMessages(useEditorContext()).toolbar;
  return (
    <>
      {onAskAI && (
        <>
          <AskAIButton onAskAI={onAskAI} />
          <ToolbarSeparator />
        </>
      )}
      <MarkToggle mark="bold" icon={Bold} label={messages.bold} shortcut="Mod-B" />
      <MarkToggle mark="italic" icon={Italic} label={messages.italic} shortcut="Mod-I" />
      <MarkToggle mark="underline" icon={Underline} label={messages.underline} shortcut="Mod-U" />
      <MarkToggle mark="strike" icon={Strikethrough} label={messages.strike} />
      <MarkToggle mark="code" icon={Code} label={messages.code} />
      <MarkToggle mark="subscript" icon={Subscript} label={messages.subscript} />
      <MarkToggle mark="superscript" icon={Superscript} label={messages.superscript} />
      <ClearFormatting />
      <ToolbarSeparator />
      <AlignToggle align="start" label={messages.alignStart} />
      <AlignToggle align="center" label={messages.alignCenter} />
      <AlignToggle align="end" label={messages.alignEnd} />
      <ToolbarSeparator />
      <ColorPicker />
      <ToolbarSeparator />
      <HighlightPicker />
      <ToolbarSeparator />
      <LinkPopover />
    </>
  );
}

/**
 * Floating toolbar shown on text selection. Pass `children` to replace the
 * default controls with `FormattingToolbar.MarkToggle` and the other parts.
 */
function FormattingToolbarView({
  editor,
  onAskAI,
  shouldShow,
  className,
  children,
}: FormattingToolbarProps) {
  return (
    <FormattingToolbarRoot editor={editor} shouldShow={shouldShow} className={className}>
      {children ?? <DefaultFormattingControls onAskAI={onAskAI} />}
    </FormattingToolbarRoot>
  );
}

export const FormattingToolbar = Object.assign(FormattingToolbarView, {
  Root: FormattingToolbarRoot,
  MarkToggle,
  AlignToggle,
  ColorPicker,
  HighlightPicker,
  LinkPopover,
  AskAIButton,
  Separator: ToolbarSeparator,
});
