import { useState } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Link2,
  Palette,
  Trash2,
} from "lucide-react";
import { Toggle, toggleVariants } from "@/components/editor/ui/toggle";
import { Separator } from "@/components/editor/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/editor/ui/popover";
import { buttonVariants } from "@/components/editor/ui/button";
import { cn } from "@/lib/utils";
import { isEditorLocked } from "@/editor-core/lock/EditorLock";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/editor/ui/tooltip";
import { MediaUrlFields } from "@/components/editor/MediaUrlFields";
import {
  fileNameFromUrl,
  validateMediaUrl,
  type MediaKind,
} from "@/lib/mediaUrl";

type MediaAlign = "left" | "center" | "right";
type MediaNodeType = "image" | "videoBlock" | "audioBlock" | "fileBlock" | "linkBlock";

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

const MEDIA_COPY: Record<
  MediaNodeType,
  { label: string; placeholder: string; kind: MediaKind }
> = {
  image: {
    label: "image",
    placeholder: "https://example.com/image.png",
    kind: "image",
  },
  videoBlock: {
    label: "video",
    placeholder: "https://youtube.com/watch?v=… or video.mp4",
    kind: "video",
  },
  audioBlock: {
    label: "audio",
    placeholder: "https://example.com/audio.mp3",
    kind: "audio",
  },
  fileBlock: {
    label: "file",
    placeholder: "https://example.com/document.pdf",
    kind: "file",
  },
  linkBlock: {
    label: "link",
    placeholder: "https://example.com",
    kind: "link",
  },
};

interface MediaToolbarProps {
  editor: Editor;
  nodeType: MediaNodeType;
}

/**
 * Floating toolbar shown when an image, video, or audio block is selected.
 */
export function MediaToolbar({ editor, nodeType }: MediaToolbarProps) {
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const copy = MEDIA_COPY[nodeType];

  const { align, background, src } = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const attrs = current.getAttributes(nodeType);
      return {
        align: (attrs.align as MediaAlign | null) ?? "center",
        background: (attrs.background as string | null) ?? null,
        src: (attrs.src as string | null) ?? "",
      };
    },
  });

  const applyUrl = () => {
    const result = validateMediaUrl(copy.kind, urlDraft);
    if (!result.ok) {
      setUrlError(result.error);
      return;
    }
    const attrsUpdate: { src: string; name?: string } = { src: result.url };
    if (nodeType === "fileBlock") attrsUpdate.name = fileNameFromUrl(result.url);
    editor.chain().focus().updateAttributes(nodeType, attrsUpdate).run();
    setUrlError(null);
    setUrlOpen(false);
  };

  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: "top" }}
      shouldShow={({ editor: current }) =>
        current.isEditable &&
        !isEditorLocked(current) &&
        current.isActive(nodeType) &&
        !!current.getAttributes(nodeType).src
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
              .updateAttributes(nodeType, { align: value })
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
        <PopoverTrigger
          className={toggleVariants({ size: "sm" })}
          aria-label="Background color"
          aria-pressed={!!background}
          onMouseDown={(event) => event.preventDefault()}
        >
          <Palette className="size-4" />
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
                        .updateAttributes(nodeType, {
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

      <Popover
        open={urlOpen}
        onOpenChange={(open) => {
          setUrlOpen(open);
          setUrlError(null);
          if (open) setUrlDraft(src);
        }}
      >
        <PopoverTrigger
          className={toggleVariants({ size: "sm" })}
          aria-label={`Replace ${copy.label}`}
          onMouseDown={(event) => event.preventDefault()}
        >
          <Link2 className="size-4" />
        </PopoverTrigger>
        <PopoverContent className="w-80" align="start">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">
              {copy.label.charAt(0).toUpperCase() + copy.label.slice(1)} URL
            </p>
            <MediaUrlFields
              value={urlDraft}
              error={urlError}
              placeholder={copy.placeholder}
              submitLabel={`Update ${copy.label}`}
              kind={copy.kind}
              onChange={(value) => {
                setUrlDraft(value);
                setUrlError(null);
              }}
              onSubmit={applyUrl}
            />
          </div>
        </PopoverContent>
      </Popover>

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      <Tooltip>
        <TooltipTrigger
          type="button"
          className={cn(buttonVariants({ size: "sm", variant: "ghost" }), "size-8 p-0")}
          aria-label={`Delete ${copy.label}`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => editor.chain().focus().deleteSelection().run()}
        >
          <Trash2 className="size-4" />
        </TooltipTrigger>
        <TooltipContent side="top">Delete {copy.label}</TooltipContent>
      </Tooltip>
    </BubbleMenu>
  );
}
