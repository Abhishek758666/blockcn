import { useEffect, useRef, useState } from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ImageIcon,
  Settings2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Toggle } from "@/components/ui/toggle";

const MIN_WIDTH = 80;

type ImageAlign = "left" | "center" | "right";

const ALIGN_OPTIONS: {
  value: ImageAlign;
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

const ALIGN_CLASS: Record<ImageAlign, string> = {
  left: "mr-auto",
  center: "mx-auto",
  right: "ml-auto",
};

/**
 * Image block NodeView: URL / align / color popover, replace controls when
 * selected, and side resize handles.
 */
export function ImageBlockView({
  node,
  updateAttributes,
  selected,
  editor,
}: ReactNodeViewProps) {
  const src = node.attrs.src as string | null;
  const alt = (node.attrs.alt as string | null) ?? "";
  const width = node.attrs.width as number | null;
  const align = (node.attrs.align as ImageAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const [draftUrl, setDraftUrl] = useState(src ?? "");
  const [open, setOpen] = useState(false);
  const [liveWidth, setLiveWidth] = useState<number | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const editable = editor.isEditable;

  useEffect(() => {
    setDraftUrl(src ?? "");
  }, [src]);

  useEffect(() => {
    if (!src && selected && editable) setOpen(true);
  }, [src, selected, editable]);

  const applyUrl = () => {
    if (!draftUrl.trim()) return;
    updateAttributes({ src: draftUrl.trim() });
    if (!src) setOpen(false);
  };

  const startResize = (event: React.PointerEvent, corner: "left" | "right") => {
    if (!editable || !imgRef.current) return;
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startWidth = imgRef.current.getBoundingClientRect().width;
    const pointerId = event.pointerId;
    const target = event.currentTarget;
    target.setPointerCapture(pointerId);

    const onMove = (moveEvent: Event) => {
      const pointer = moveEvent as PointerEvent;
      const delta =
        corner === "right"
          ? pointer.clientX - startX
          : startX - pointer.clientX;
      setLiveWidth(Math.max(MIN_WIDTH, Math.round(startWidth + delta)));
    };

    const onUp = (upEvent: Event) => {
      const pointer = upEvent as PointerEvent;
      target.releasePointerCapture(pointerId);
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerup", onUp);
      target.removeEventListener("pointercancel", onUp);

      const delta =
        corner === "right"
          ? pointer.clientX - startX
          : startX - pointer.clientX;
      const next = Math.max(MIN_WIDTH, Math.round(startWidth + delta));
      setLiveWidth(null);
      updateAttributes({ width: next, height: null });
    };

    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerup", onUp);
    target.addEventListener("pointercancel", onUp);
  };

  const displayWidth = liveWidth ?? width ?? undefined;

  const panel = (
    <ImagePanel
      draftUrl={draftUrl}
      setDraftUrl={setDraftUrl}
      onApplyUrl={applyUrl}
      urlAction={src ? "Update image" : "Embed image"}
      title={src ? "Image" : "Embed image from URL"}
      align={align}
      background={background}
      onAlignChange={(value) => updateAttributes({ align: value })}
      onBackgroundChange={(value) => updateAttributes({ background: value })}
      showStyleOptions={Boolean(src)}
    />
  );

  if (!src) {
    return (
      <NodeViewWrapper as="div" contentEditable={false} className="my-1">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={!editable}
              onMouseDown={(event) => event.preventDefault()}
              className="flex w-full items-center gap-2 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted disabled:pointer-events-none"
            >
              <ImageIcon className="size-4" />
              Add an image
            </button>
          </PopoverTrigger>
          <PopoverContent
            className="w-72 p-3"
            align="start"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            {panel}
          </PopoverContent>
        </Popover>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper
      as="div"
      contentEditable={false}
      className={`group relative my-1 max-w-full ${
        selected ? "rounded-md ring-2 ring-ring ring-offset-2" : ""
      }`}
    >
      <div
        className={`relative max-w-full rounded-md p-2 ${ALIGN_CLASS[align]}`}
        style={{
          width: displayWidth ?? "100%",
          backgroundColor: background ?? undefined,
        }}
      >
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          draggable={false}
          className="block h-auto max-w-full rounded-md"
          style={{ width: displayWidth ? "100%" : undefined }}
        />

        {editable && selected && (
          <>
            <button
              type="button"
              aria-label="Resize image"
              onPointerDown={(event) => startResize(event, "left")}
              className="absolute top-1/2 left-0 z-10 size-3 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-background bg-ring shadow"
            />
            <button
              type="button"
              aria-label="Resize image"
              onPointerDown={(event) => startResize(event, "right")}
              className="absolute top-1/2 right-0 z-10 size-3 translate-x-1/2 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-background bg-ring shadow"
            />

            <div className="absolute top-2 right-2 z-10">
              <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="gap-1.5 shadow"
                    onMouseDown={(event) => event.preventDefault()}
                  >
                    <Settings2 className="size-3.5" />
                    Edit
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-72 p-3"
                  align="end"
                  onOpenAutoFocus={(event) => event.preventDefault()}
                  onCloseAutoFocus={(event) => event.preventDefault()}
                >
                  {panel}
                </PopoverContent>
              </Popover>
            </div>
          </>
        )}
      </div>
    </NodeViewWrapper>
  );
}

function ImagePanel({
  draftUrl,
  setDraftUrl,
  onApplyUrl,
  urlAction,
  title,
  align,
  background,
  onAlignChange,
  onBackgroundChange,
  showStyleOptions,
}: {
  draftUrl: string;
  setDraftUrl: (value: string) => void;
  onApplyUrl: () => void;
  urlAction: string;
  title: string;
  align: ImageAlign;
  background: string | null;
  onAlignChange: (value: ImageAlign) => void;
  onBackgroundChange: (value: string | null) => void;
  showStyleOptions: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium">{title}</p>

      <div className="flex flex-col gap-2">
        <Input
          autoFocus={!showStyleOptions}
          placeholder="https://example.com/image.png"
          value={draftUrl}
          onChange={(e) => setDraftUrl(e.target.value)}
          onMouseDown={(event) => event.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onApplyUrl();
            }
          }}
        />
        <Button size="sm" onClick={onApplyUrl}>
          {urlAction}
        </Button>
      </div>

      {showStyleOptions && (
        <>
          <Separator />

          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium text-muted-foreground">Align</p>
            <div className="flex gap-1">
              {ALIGN_OPTIONS.map(({ value, label, icon: Icon }) => (
                <Toggle
                  key={value}
                  size="sm"
                  variant="outline"
                  pressed={align === value}
                  onPressedChange={() => onAlignChange(value)}
                  aria-label={label}
                  className="flex-1"
                >
                  <Icon className="size-4" />
                </Toggle>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium text-muted-foreground">Color</p>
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
                    onClick={() => onBackgroundChange(color.value)}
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
        </>
      )}
    </div>
  );
}
