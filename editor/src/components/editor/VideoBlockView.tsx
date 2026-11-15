import { useEffect, useRef, useState } from "react";
import { useMessages } from "../../components/editor/messagesContext";
import { NodeViewWrapper, useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { Video } from "lucide-react";
import { MediaEmptyState } from "./MediaEmptyState";
import { parseVideoUrl } from "../../lib/mediaUrl";
import { LazyMount } from "../../components/editor/LazyMount";

const MIN_WIDTH = 160;

type MediaAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<MediaAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

/**
 * Video block NodeView: empty-state upload / URL embed, YouTube/Vimeo iframe or
 * native video player, selection ring, and resize handles.
 */
export function VideoBlockView({
  node,
  updateAttributes,
  selected,
  editor,
  getPos,
}: ReactNodeViewProps) {
  const messages = useMessages(editor);
  const src = node.attrs.src as string | null;
  const width = node.attrs.width as number | null;
  const align = (node.attrs.align as MediaAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const [loadError, setLoadError] = useState(false);
  const [liveWidth, setLiveWidth] = useState<number | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable,
  });
  const embed = src ? parseVideoUrl(src) : null;

  useEffect(() => {
    setLoadError(false);
  }, [src]);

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
        <MediaEmptyState
          editor={editor}
          kind="video"
          icon={Video}
          label={messages.media.kinds.video.add}
          noun={messages.media.kinds.video.noun}
          fileLabel={messages.media.kinds.video.file}
          placeholder={messages.media.kinds.video.placeholder}
          hint={messages.media.kinds.video.hint}
          selected={selected}
          uploadAttrs={node.attrs}
          getPos={getPos}
          onEmbed={(url) => updateAttributes({ src: url })}
        />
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
            <LazyMount
              className="size-full"
              placeholder={<div className="size-full min-h-40 bg-muted" />}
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
                  title={embed.kind === "youtube" ? messages.media.youtubeVideo : messages.media.vimeoVideo}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  className="absolute inset-0 size-full rounded-md border-0"
                />
              ) : (
                <p className="px-3 py-6 text-sm text-destructive" role="alert">
                  {messages.media.invalidVideo}
                </p>
              )}
            </LazyMount>
          </div>
          {loadError ? (
            <p className="mt-2 text-xs text-destructive" role="alert">
              {messages.media.loadFailed.video}
            </p>
          ) : null}

          {editable && selected && (
            <>
              <button
                type="button"
                aria-label={messages.media.resizeVideo}
                onPointerDown={(event) => startResize(event, "left")}
                className="absolute top-1/2 left-0 z-10 size-3 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-background bg-ring shadow"
              />
              <button
                type="button"
                aria-label={messages.media.resizeVideo}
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
