import { useEffect, useRef, useState } from "react";
import { NodeViewWrapper, useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { Video } from "lucide-react";
import { MediaUrlFields } from "@/components/editor/MediaUrlFields";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/editor/ui/popover";
import { parseVideoUrl, validateMediaUrl } from "@/lib/mediaUrl";

const MIN_WIDTH = 160;

type MediaAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<MediaAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

/**
 * Video block NodeView: empty-state URL embed, YouTube/Vimeo iframe or
 * native video player, selection ring, and resize handles.
 */
export function VideoBlockView({
  node,
  updateAttributes,
  selected,
  editor,
}: ReactNodeViewProps) {
  const src = node.attrs.src as string | null;
  const width = node.attrs.width as number | null;
  const align = (node.attrs.align as MediaAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const [draftUrl, setDraftUrl] = useState(src ?? "");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [liveWidth, setLiveWidth] = useState<number | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable,
  });
  const embed = src ? parseVideoUrl(src) : null;

  useEffect(() => {
    setDraftUrl(src ?? "");
    setLoadError(false);
  }, [src]);

  useEffect(() => {
    if (!src && selected && editable) setOpen(true);
  }, [src, selected, editable]);

  const applyUrl = () => {
    const result = validateMediaUrl("video", draftUrl);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    updateAttributes({ src: result.url });
    setOpen(false);
  };

  const startResize = (event: React.PointerEvent, corner: "left" | "right") => {
    if (!editable || !frameRef.current) return;
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startWidth = frameRef.current.getBoundingClientRect().width;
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
      updateAttributes({ width: next });
    };

    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerup", onUp);
    target.addEventListener("pointercancel", onUp);
  };

  const displayWidth = liveWidth ?? width ?? undefined;

  if (!src) {
    return (
      <NodeViewWrapper as="div" contentEditable={false} className="my-1 w-full">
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
              <Video className="size-4" />
              Add a video
            </PopoverTrigger>
          <PopoverContent
            className="w-80 p-3"
            align="start"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            <div className="flex flex-col gap-3">
              <p className="text-sm font-medium">Embed video from URL</p>
              <p className="text-xs text-muted-foreground">
                Direct file, YouTube, or Vimeo.
              </p>
              <MediaUrlFields
                value={draftUrl}
                error={error}
                placeholder="https://youtube.com/watch?v=… or video.mp4"
                submitLabel="Embed video"
                kind="video"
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
      className="video-block my-1 w-full max-w-full"
    >
      <div className={`flex w-full max-w-full ${ALIGN_CLASS[align]}`}>
        <div
          className={`relative max-w-full rounded-md p-2 ${
            displayWidth ? "w-fit" : "w-full"
          } ${selected ? "ring-2 ring-ring ring-offset-2" : ""}`}
          style={{
            backgroundColor: background ?? undefined,
          }}
        >
          <div
            ref={frameRef}
            className="relative max-w-full overflow-hidden rounded-md"
            style={{
              width: displayWidth ?? "100%",
              aspectRatio: embed && embed.kind !== "file" ? "16 / 9" : undefined,
            }}
          >
            {embed?.kind === "file" ? (
              <video
                src={embed.src}
                controls
                playsInline
                preload="metadata"
                className="block h-auto w-full rounded-md"
                onError={() => setLoadError(true)}
                onLoadedData={() => setLoadError(false)}
              />
            ) : embed ? (
              <iframe
                src={embed.embedSrc}
                title={embed.kind === "youtube" ? "YouTube video" : "Vimeo video"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="absolute inset-0 size-full rounded-md border-0"
              />
            ) : (
              <p className="px-3 py-6 text-sm text-destructive" role="alert">
                This isn’t a valid video URL. Use YouTube, Vimeo, or a video file.
              </p>
            )}
          </div>
          {loadError ? (
            <p className="mt-2 text-xs text-destructive" role="alert">
              Couldn’t load this video. Check the URL.
            </p>
          ) : null}

          {editable && selected && (
            <>
              <button
                type="button"
                aria-label="Resize video"
                onPointerDown={(event) => startResize(event, "left")}
                className="absolute top-1/2 left-0 z-10 size-3 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-background bg-ring shadow"
              />
              <button
                type="button"
                aria-label="Resize video"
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
