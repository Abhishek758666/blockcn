import { useState, type ReactElement } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Link2,
  Palette,
  RotateCw,
  TextCursorInput,
  Trash2,
} from "lucide-react";
import { Toggle, toggleVariants } from "@/components/ui/toggle";
import { Separator } from "@/components/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useMessages } from "../../components/editor/messagesContext";
import { popupSize } from "../../editor-core/popup";
import { format } from "../../editor-core/i18n/messages";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { MediaUrlFields } from "./MediaUrlFields";
import {
  fileNameFromUrl,
  validateMediaUrl,
  type MediaKind,
} from "../../lib/mediaUrl";
import { returnFocusToEditor, triggerAs } from "./primitives";

type MediaAlign = "left" | "center" | "right";
type MediaNodeType = "image" | "videoBlock" | "audioBlock" | "fileBlock" | "linkBlock";

function IconTooltip({ label, children }: { label: string; children: ReactElement }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger {...triggerAs(children)} />
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

const ALIGN_OPTIONS: {
  value: MediaAlign;
  label: "alignLeft" | "alignCenter" | "alignRight";
  icon: typeof AlignLeft;
}[] = [
  { value: "left", label: "alignLeft", icon: AlignLeft },
  { value: "center", label: "alignCenter", icon: AlignCenter },
  { value: "right", label: "alignRight", icon: AlignRight },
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

/** Which media kind each node is; its words and placeholder come from `messages.media.kinds`. */
const MEDIA_COPY: Record<MediaNodeType, { kind: MediaKind }> = {
  image: { kind: "image" },
  videoBlock: { kind: "video" },
  audioBlock: { kind: "audio" },
  fileBlock: { kind: "file" },
  linkBlock: { kind: "link" },
};

const capitalize = (value: string) => value.charAt(0).toLocaleUpperCase() + value.slice(1);

function MediaBackgroundButton({
  editor,
  nodeType,
  background,
}: {
  editor: Editor;
  nodeType: MediaNodeType;
  background: string | null;
}) {
  const messages = useMessages(editor);
  // Closed here, not by focus leaving: Base UI popovers stay open when focus moves to the editor.
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <IconTooltip label={messages.media.toolbar.backgroundColor}>
        <PopoverTrigger
          className={toggleVariants({ size: "sm" })}
          aria-label={messages.media.toolbar.backgroundColor}
          aria-pressed={!!background}
          onMouseDown={(event) => event.preventDefault()}
        >
          <Palette className="size-4" />
        </PopoverTrigger>
      </IconTooltip>
      <PopoverContent className="w-56 p-3" align="start" {...returnFocusToEditor(editor)}>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{messages.media.toolbar.background}</p>
          <div className="flex flex-wrap gap-1.5">
            {COLOR_OPTIONS.map((color) => {
              const active = background === color.value;
              const name = messages.colors[color.label.toLowerCase()] ?? color.label;
              return (
                <button
                  key={color.label}
                  type="button"
                  title={name}
                  aria-label={name}
                  aria-pressed={active}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setOpen(false);
                    editor.chain().focus().updateAttributes(nodeType, { background: color.value }).run();
                  }}
                  className={`size-6 rounded-full border border-border transition-shadow ${
                    active ? "ring-2 ring-ring ring-offset-1" : ""
                  } ${
                    color.value == null
                      ? "bg-[linear-gradient(to_bottom_right,transparent_46%,var(--border)_46%,var(--border)_54%,transparent_54%)]"
                      : ""
                  }`}
                  style={color.value != null ? { backgroundColor: color.swatch } : undefined}
                />
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

interface MediaToolbarProps {
  editor: Editor;
  nodeType: MediaNodeType;
}

/**
 * Floating toolbar shown when an image, video, or audio block is selected.
 */
export function MediaToolbar({ editor, nodeType }: MediaToolbarProps) {
  const [urlOpen, setUrlOpen] = useState(false);
  const [altOpen, setAltOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const copy = MEDIA_COPY[nodeType];
  const messages = useMessages(editor);
  const noun = messages.media.kinds[copy.kind].noun;

  const { align, background, src, alt, rotate } = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const attrs = current.getAttributes(nodeType);
      return {
        align: (attrs.align as MediaAlign | null) ?? "center",
        background: (attrs.background as string | null) ?? null,
        src: (attrs.src as string | null) ?? "",
        alt: (attrs.alt as string | null) ?? "",
        rotate: Number(attrs.rotate) || 0,
      };
    },
  });

  const applyUrl = () => {
    const result = validateMediaUrl(copy.kind, urlDraft);
    if (!result.ok) {
      setUrlError(messages.media.url[result.code]);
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
      options={{ placement: "top", shift: { padding: 8 }, size: popupSize }}
      shouldShow={({ editor: current }) =>
        current.isEditable &&
        !isEditorLocked(current) &&
        current.isActive(nodeType) &&
        !!current.getAttributes(nodeType).src
      }
      className="z-50 flex max-w-[calc(100vw-16px)] items-center gap-0.5 overflow-x-auto rounded-lg border border-border bg-popover p-1 shadow-md"
    >
      {ALIGN_OPTIONS.map(({ value, label, icon: Icon }) => (
        <IconTooltip key={value} label={messages.toolbar[label]}>
          <Toggle
            size="sm"
            pressed={align === value}
            onPressedChange={() =>
              editor
                .chain()
                .focus()
                .updateAttributes(nodeType, { align: value })
                .run()
            }
            aria-label={messages.toolbar[label]}
            onMouseDown={(event) => event.preventDefault()}
          >
            <Icon className="size-4" />
          </Toggle>
        </IconTooltip>
      ))}

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      {nodeType === "image" || nodeType === "videoBlock" ? null : (
        <MediaBackgroundButton editor={editor} nodeType={nodeType} background={background} />
      )}

      <Popover
        open={urlOpen}
        onOpenChange={(open) => {
          setUrlOpen(open);
          setUrlError(null);
          if (open) setUrlDraft(src);
        }}
      >
        <IconTooltip label={format(messages.media.toolbar.replace, { noun })}>
          <PopoverTrigger
            className={toggleVariants({ size: "sm" })}
            aria-label={format(messages.media.toolbar.replace, { noun })}
            onMouseDown={(event) => event.preventDefault()}
          >
            <Link2 className="size-4" />
          </PopoverTrigger>
        </IconTooltip>
        <PopoverContent className="w-80" align="start" {...returnFocusToEditor(editor)}>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">
              {capitalize(format(messages.media.toolbar.urlTitle, { noun }))}
            </p>
            <MediaUrlFields
              value={urlDraft}
              error={urlError}
              placeholder={messages.media.kinds[copy.kind].placeholder}
              submitLabel={format(messages.media.toolbar.update, { noun })}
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

      {nodeType === "image" ? (
        <Popover open={altOpen} onOpenChange={setAltOpen}>
          <IconTooltip label={messages.media.toolbar.alt}>
            <PopoverTrigger
              className={toggleVariants({ size: "sm" })}
              aria-label={messages.media.toolbar.alt}
              onMouseDown={(event) => event.preventDefault()}
            >
              <TextCursorInput className="size-4" />
            </PopoverTrigger>
          </IconTooltip>
          <PopoverContent className="w-72" align="start" {...returnFocusToEditor(editor)}>
            <label className="flex flex-col gap-1 text-sm font-medium">
              {messages.media.toolbar.alt}
              <input
                aria-label={messages.media.toolbar.alt}
                placeholder={messages.media.toolbar.altPlaceholder}
                defaultValue={alt}
                className="rounded-md border border-border bg-background px-2 py-1 text-sm font-normal"
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  const value = event.currentTarget.value.trim();
                  editor.chain().focus().updateAttributes("image", { alt: value || null }).run();
                  setAltOpen(false);
                }}
                onBlur={(event) => {
                  const value = event.currentTarget.value.trim();
                  editor.chain().focus().updateAttributes("image", { alt: value || null }).run();
                }}
              />
            </label>
          </PopoverContent>
        </Popover>
      ) : null}

      {nodeType === "image" ? (
        <IconTooltip label={messages.media.rotate}>
          <button
            type="button"
            className={cn(buttonVariants({ size: "sm", variant: "ghost" }), "size-8 p-0")}
            aria-label={messages.media.rotate}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() =>
              editor.chain().focus().updateAttributes("image", { rotate: (rotate + 90) % 360 }).run()
            }
          >
            <RotateCw className="size-4" />
          </button>
        </IconTooltip>
      ) : null}

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      <IconTooltip label={format(messages.media.toolbar.delete, { noun })}>
        <button
          type="button"
          className={cn(buttonVariants({ size: "sm", variant: "ghost" }), "size-8 p-0")}
          aria-label={format(messages.media.toolbar.delete, { noun })}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => editor.chain().focus().deleteSelection().run()}
        >
          <Trash2 className="size-4" />
        </button>
      </IconTooltip>
    </BubbleMenu>
  );
}
