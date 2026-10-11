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
import { cn } from "@/lib/utils";

type TextAlign = "left" | "center" | "right";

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
  return (
    <div className="grid grid-cols-5 gap-2">
      {colors.map((swatch) => {
        const selected = swatch.value === active;
        const preview = swatch.preview ?? swatch.value;
        return (
          <button
            key={swatch.name}
            type="button"
            aria-label={swatch.name}
            aria-pressed={selected}
            title={swatch.name}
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
  return (
    <EditorContext.Provider value={{ editor }}>
      <BubbleMenu
        editor={editor}
        options={{ placement: "top" }}
        shouldShow={shouldShow ?? shouldShowTextToolbar}
        className={cn(
          "flex items-center gap-0.5 rounded-lg border border-border bg-popover p-1 shadow-md",
          className,
        )}
      >
        {children}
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

function AlignToggle({
  align,
  icon: Icon,
  label,
}: {
  align: TextAlign;
  icon: LucideIcon;
  label: string;
}) {
  const editor = useEditorContext();
  const pressed = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isActive({ textAlign: align }),
  });
  return (
    <Toggle
      size="sm"
      pressed={pressed}
      aria-label={label}
      onMouseDown={keepSelection}
      onPressedChange={() => editor.chain().focus().setTextAlign(align).run()}
    >
      <Icon className="size-4" />
    </Toggle>
  );
}

function ColorPicker({ colors = TEXT_PALETTE }: { colors?: readonly ColorSwatch[] }) {
  const editor = useEditorContext();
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
        aria-label="Text color"
        aria-pressed={!!color}
      >
        <Palette className="size-4" />
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3">
        <div className="space-y-3">
          <SwatchGrid colors={colors} active={color} onSelect={apply} />
          <SeparatorRoot />
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Custom</span>
            <input
              type="color"
              aria-label="Custom text color"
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
            Clear color
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function HighlightPicker({ colors = HIGHLIGHT_PALETTE }: { colors?: readonly ColorSwatch[] }) {
  const editor = useEditorContext();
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
        aria-label="Highlight"
        aria-pressed={highlight !== null}
        onMouseDown={(event) => event.preventDefault()}
      >
        <Highlighter className="size-4" />
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3">
        <div className="space-y-3">
          <SwatchGrid colors={colors} active={highlight} onSelect={apply} />
          <SeparatorRoot />
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Custom</span>
            <input
              type="color"
              aria-label="Custom highlight color"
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
            Clear highlight
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function LinkPopover() {
  const editor = useEditorContext();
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
        aria-label="Link"
      >
        <Link2 className="size-4" />
      </PopoverTrigger>
      <PopoverContent className="w-72" align="start">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Link</p>
          <Input
            autoFocus
            placeholder="https://example.com"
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
            {draft.trim() ? "Apply" : "Remove link"}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ClearFormatting() {
  const editor = useEditorContext();
  return (
    <Button
      variant="ghost"
      size="sm"
      className="size-8 px-0"
      aria-label="Clear formatting"
      onMouseDown={keepSelection}
      onClick={() => editor.chain().focus().unsetAllMarks().run()}
    >
      <RemoveFormatting className="size-4" />
    </Button>
  );
}

function AskAIButton({ onAskAI }: { onAskAI: () => void }) {
  return (
    <Toggle size="sm" pressed={false} aria-label="Ask AI" onPressedChange={onAskAI}>
      <Sparkles className="size-4 text-primary" />
      Ask AI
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
  return (
    <>
      {onAskAI && (
        <>
          <AskAIButton onAskAI={onAskAI} />
          <ToolbarSeparator />
        </>
      )}
      <MarkToggle mark="bold" icon={Bold} label="Bold" shortcut="Mod-B" />
      <MarkToggle mark="italic" icon={Italic} label="Italic" shortcut="Mod-I" />
      <MarkToggle mark="underline" icon={Underline} label="Underline" shortcut="Mod-U" />
      <MarkToggle mark="strike" icon={Strikethrough} label="Strikethrough" />
      <MarkToggle mark="code" icon={Code} label="Inline code" />
      <MarkToggle mark="subscript" icon={Subscript} label="Subscript" />
      <MarkToggle mark="superscript" icon={Superscript} label="Superscript" />
      <ClearFormatting />
      <ToolbarSeparator />
      <AlignToggle align="left" icon={AlignLeft} label="Align left" />
      <AlignToggle align="center" icon={AlignCenter} label="Align center" />
      <AlignToggle align="right" icon={AlignRight} label="Align right" />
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
