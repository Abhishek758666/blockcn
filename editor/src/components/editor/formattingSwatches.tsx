"use client";

import { useState } from "react";
import { useEditorState } from "@tiptap/react";
import { Highlighter, Palette } from "lucide-react";
import { useEditorContext } from "../../components/editor/editorContext";
import { useMessages } from "../../components/editor/messagesContext";
import { hasExtension, hasMark } from "../../editor-core/schema/coreAvailability";
import {
  HIGHLIGHT_PALETTE,
  TEXT_PALETTE,
  type ColorSwatch,
} from "../../lib/colorPalette";
import { cn } from "@/lib/utils";
import { Button, EditorPopover, TriggerButton, toggleVariants } from "./kit";

function storedColor(value: string | null | undefined): string | null {
  return value ? value : null;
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

export function ColorPicker({ colors = TEXT_PALETTE }: { colors?: readonly ColorSwatch[] }) {
  const editor = useEditorContext();
  const messages = useMessages(editor).toolbar;
  const available = hasExtension(editor, "color");
  const color = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      if (!available) return null;
      const value = current.getAttributes("textStyle").color;
      return storedColor(typeof value === "string" ? value : null);
    },
  });
  // Closed here, not by focus leaving: Base UI popovers stay open when focus moves to the editor.
  const [open, setOpen] = useState(false);
  const apply = (swatch: ColorSwatch) => {
    setOpen(false);
    if (swatch.value == null) {
      editor.chain().focus().unsetColor().run();
      return;
    }
    editor.chain().focus().setColor(swatch.value).run();
  };
  if (!available) return null;
  return (
    <EditorPopover
      open={open}
      onOpenChange={setOpen}
      tooltip={messages.textColor}
      trigger={
        <TriggerButton
          className={toggleVariants({ size: "sm" })}
          aria-label={messages.textColor}
          aria-pressed={!!color}
        >
          <Palette className="size-4" />
        </TriggerButton>
      }
      className="w-64 p-3"
      returnFocusTo={editor}
    >
      <div className="space-y-3">
        <SwatchGrid colors={colors} active={color} onSelect={apply} />
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => editor.chain().focus().unsetColor().run()}
        >
          {messages.clearColor}
        </Button>
      </div>
    </EditorPopover>
  );
}

export function HighlightPicker({ colors = HIGHLIGHT_PALETTE }: { colors?: readonly ColorSwatch[] }) {
  const editor = useEditorContext();
  const messages = useMessages(editor).toolbar;
  const available = hasMark(editor, "highlight");
  const highlight = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      if (!available || !current.isActive("highlight")) return null;
      const value = current.getAttributes("highlight").color;
      return storedColor(typeof value === "string" ? value : null);
    },
  });
  // Closed here, not by focus leaving: Base UI popovers stay open when focus moves to the editor.
  const [open, setOpen] = useState(false);
  const apply = (swatch: ColorSwatch) => {
    setOpen(false);
    if (swatch.value == null) {
      editor.chain().focus().unsetHighlight().run();
      return;
    }
    editor.chain().focus().setHighlight({ color: swatch.value }).run();
  };
  if (!available) return null;
  return (
    <EditorPopover
      open={open}
      onOpenChange={setOpen}
      tooltip={messages.highlight}
      trigger={
        <TriggerButton
          className={toggleVariants({ size: "sm" })}
          aria-label={messages.highlight}
          aria-pressed={highlight !== null}
          onMouseDown={(event) => event.preventDefault()}
        >
          <Highlighter className="size-4" />
        </TriggerButton>
      }
      className="w-64 p-3"
      returnFocusTo={editor}
    >
      <div className="space-y-3">
        <SwatchGrid colors={colors} active={highlight} onSelect={apply} />
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => editor.chain().focus().unsetHighlight().run()}
        >
          {messages.clearHighlight}
        </Button>
      </div>
    </EditorPopover>
  );
}
