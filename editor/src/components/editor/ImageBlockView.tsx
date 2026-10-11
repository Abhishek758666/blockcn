import { useEffect, useRef, useState } from "react";
import { NodeViewWrapper, useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { ImageIcon } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/editor/ui/popover";
import { MediaUrlFields } from "@/components/editor/MediaUrlFields";
import { validateMediaUrl } from "@/lib/mediaUrl";

const MIN_WIDTH = 80;

type ImageAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<ImageAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

/**
 * Image block NodeView: empty-state URL embed, selection ring, and resize
 * handles. Align / color / replace live in MediaToolbar (BubbleMenu).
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
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [liveWidth, setLiveWidth] = useState<number | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable,
  });

  useEffect(() => {
    setDraftUrl(src ?? "");
    setLoadError(false);
  }, [src]);

  useEffect(() => {
    if (!src && selected && editable) setOpen(true);
  }, [src, selected, editable]);

  const applyUrl = () => {
    const result = validateMediaUrl("image", draftUrl);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    updateAttributes({ src: result.url });
    setOpen(false);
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

  if (!src) {
    return (
      <NodeViewWrapper as="div" contentEditable={false} className="my-1">
        <Popover
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) setError(null);
          }}
        >
          <PopoverTrigger
              type="button"
              disabled={!editable}
              onMouseDown={(event) => event.preventDefault()}
              className="flex w-full items-center gap-2 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted disabled:pointer-events-none"
            >
              <ImageIcon className="size-4" />
              Add an image
            </PopoverTrigger>
          <PopoverContent
            className="w-72 p-3"
            align="start"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            <div className="flex flex-col gap-3">
              <p className="text-sm font-medium">Embed image from URL</p>
              <MediaUrlFields
                value={draftUrl}
                error={error}
                placeholder="https://example.com/image.png"
                submitLabel="Embed image"
                kind="image"
                onChange={(value) => {
                  setDraftUrl(value);
                  setError(null);
                }}
                onSubmit={applyUrl}
              />
            </div>
          </PopoverContent>
        </Popover>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper
      as="div"
      contentEditable={false}
      className="image-block my-1 w-full max-w-full"
    >
      {/* Full-width row owns alignment; frame shrinks to the image. */}
      <div className={`flex w-full max-w-full ${ALIGN_CLASS[align]}`}>
        <div
          className={`relative w-fit max-w-full rounded-md p-2 ${
            selected ? "ring-2 ring-ring ring-offset-2" : ""
          }`}
          style={{
            backgroundColor: background ?? undefined,
          }}
        >
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            draggable={false}
            className="block h-auto max-w-full rounded-md"
            style={{
              width: displayWidth ?? "auto",
            }}
            onError={() => setLoadError(true)}
            onLoad={() => setLoadError(false)}
          />
          {loadError ? (
            <p className="mt-2 text-xs text-destructive" role="alert">
              Couldn’t load this image. Check the URL.
            </p>
          ) : null}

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
            </>
          )}
        </div>
      </div>
    </NodeViewWrapper>
  );
}
