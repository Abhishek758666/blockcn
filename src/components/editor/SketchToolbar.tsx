import type { Editor } from "@tiptap/core";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Palette,
  Trash2,
} from "lucide-react";
import { Toggle } from "@/components/ui/toggle";
import { Separator } from "@/components/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type MediaAlign = "left" | "center" | "right";

const ALIGN_OPTIONS: {
  value: MediaAlign;
  label: string;
  icon: typeof AlignLeft;
}[] = [
  { value: "left", label: "Align left", icon: AlignLeft },
  { value: "center", label: "Align center", icon: AlignCenter },
  { value: "right", label: "Align right", icon: AlignRight },
];

const COLOR_OPTIONS: { value: string | null; label: string; swatch: string }[] =
  [
    { value: null, label: "Default", swatch: "transparent" },
    { value: "#f1f5f9", label: "Gray", swatch: "#f1f5f9" },
    { value: "#fee2e2", label: "Red", swatch: "#fee2e2" },
    { value: "#ffedd5", label: "Orange", swatch: "#ffedd5" },
    { value: "#fef9c3", label: "Yellow", swatch: "#fef9c3" },
    { value: "#dcfce7", label: "Green", swatch: "#dcfce7" },
    { value: "#e0f2fe", label: "Blue", swatch: "#e0f2fe" },
    { value: "#f3e8ff", label: "Purple", swatch: "#f3e8ff" },
    { value: "#fce7f3", label: "Pink", swatch: "#fce7f3" },
  ];

interface SketchToolbarProps {
  editor: Editor;
}

/**
 * Floating toolbar shown when a sketch block is selected.
 */
export function SketchToolbar({ editor }: SketchToolbarProps) {
  const attrs = editor.getAttributes("sketchBlock");
  const align = (attrs.align as MediaAlign | null) ?? "center";
  const background = (attrs.background as string | null) ?? null;

  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: "top" }}
      shouldShow={({ editor: current }) =>
        current.isEditable && current.isActive("sketchBlock")
      }
      className="flex items-center gap-0.5 rounded-lg border border-border bg-popover p-1 shadow-md"
    >
      {ALIGN_OPTIONS.map(({ value, label, icon: Icon }) => (
        <Toggle
          key={value}
          size="sm"
          pressed={align === value}
          onPressedChange={() =>
            editor
              .chain()
              .focus()
              .updateAttributes("sketchBlock", { align: value })
              .run()
          }
          aria-label={label}
          onMouseDown={(event) => event.preventDefault()}
        >
          <Icon className="size-4" />
        </Toggle>
      ))}

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      <Popover>
        <PopoverTrigger asChild>
          <Toggle
            size="sm"
            aria-label="Background color"
            pressed={!!background}
            onMouseDown={(event) => event.preventDefault()}
          >
            <Palette className="size-4" />
          </Toggle>
        </PopoverTrigger>
        <PopoverContent className="w-56 p-3" align="start">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Background</p>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_OPTIONS.map((color) => {
                const active = background === color.value;
                return (
                  <button
                    key={color.label}
                    type="button"
                    title={color.label}
                    aria-label={color.label}
                    aria-pressed={active}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() =>
                      editor
                        .chain()
                        .focus()
                        .updateAttributes("sketchBlock", {
                          background: color.value,
                        })
                        .run()
                    }
                    className={`size-6 rounded-full border border-border transition-shadow ${
                      active ? "ring-2 ring-ring ring-offset-1" : ""
                    } ${
                      color.value == null
                        ? "bg-[linear-gradient(to_bottom_right,transparent_46%,var(--border)_46%,var(--border)_54%,transparent_54%)]"
                        : ""
                    }`}
                    style={
                      color.value != null
                        ? { backgroundColor: color.swatch }
                        : undefined
                    }
                  />
                );
              })}
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="size-8 p-0"
            aria-label="Delete sketch"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => editor.chain().focus().deleteSelection().run()}
          >
            <Trash2 className="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">Delete sketch</TooltipContent>
      </Tooltip>
    </BubbleMenu>
  );
}
