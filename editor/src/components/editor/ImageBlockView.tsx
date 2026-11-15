import { useEffect, useRef, useState } from "react";
import { useMessages } from "../../components/editor/messagesContext";
import { NodeViewWrapper, useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { ImageIcon } from "lucide-react";
import { MediaEmptyState } from "./MediaEmptyState";
import { LazyMount } from "../../components/editor/LazyMount";
import { imageFrameStyle } from "../../lib/export/html";

const MIN_WIDTH = 80;

type ImageAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<ImageAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

/**
 * Image block NodeView: empty-state upload / URL embed, selection ring,
 * resize handles, and caption. Align / color / replace live in MediaToolbar
 * (BubbleMenu).
 */
export function ImageBlockView({
  node,
  updateAttributes,
  selected,
  editor,
  getPos,
}: ReactNodeViewProps) {
  const messages = useMessages(editor);
  const src = node.attrs.src as string | null;
  const alt = (node.attrs.alt as string | null) ?? "";
  const width = node.attrs.width as number | null;
  const align = (node.attrs.align as ImageAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const caption = (node.attrs.caption as string | null) ?? "";
  const rotate = Number(node.attrs.rotate) || 0;
  const frame = imageFrameStyle(node.attrs as Record<string, unknown>);
  const [loadError, setLoadError] = useState(false);
  const [liveWidth, setLiveWidth] = useState<number | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable,
  });

  useEffect(() => {
    setLoadError(false);
  }, [src]);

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
        <MediaEmptyState
          editor={editor}
          kind="image"
          icon={ImageIcon}
          label={messages.media.kinds.image.add}
          noun={messages.media.kinds.image.noun}
          fileLabel={messages.media.kinds.image.file}
          placeholder={messages.media.kinds.image.placeholder}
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
          <LazyMount
            className="block max-w-full"
            placeholder={
              <div
                className="block max-w-full rounded-md bg-muted"
                style={{ width: displayWidth ?? 320, height: 180 }}
              />
            }
          >
            <img
              ref={imgRef}
              src={src}
              alt={alt}
              draggable={false}
              className="block h-auto max-w-full rounded-md"
              style={{
                width: displayWidth ?? "auto",
                ...frame,
              }}
              onError={() => setLoadError(true)}
              onLoad={() => setLoadError(false)}
            />
          </LazyMount>
          {loadError ? (
            <p className="mt-2 text-xs text-destructive" role="alert">
              {messages.media.loadFailed.image}
            </p>
          ) : null}
          {editable && (selected || caption) ? (
            <input
              aria-label={messages.media.caption}
              placeholder={messages.media.captionPlaceholder}
              value={caption}
              onChange={(event) =>
                updateAttributes({ caption: event.target.value || null })
              }
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === "Escape") {
                  event.preventDefault();
                  editor.commands.focus();
                }
              }}
              size={1}
              className="mt-2 block w-full bg-transparent text-center text-sm text-muted-foreground outline-none placeholder:text-muted-foreground/60"
            />
          ) : caption ? (
            <p className="mt-2 text-center text-sm text-muted-foreground">{caption}</p>
          ) : null}

          {editable && selected ? (
            <div className="mt-2 flex flex-wrap items-center gap-1" contentEditable={false}>
              <button
                type="button"
                aria-label={messages.media.rotate}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => updateAttributes({ rotate: (rotate + 90) % 360 })}
              >
                {messages.media.rotate}
              </button>
              {(
                [
                  ["cropX", messages.media.cropStart],
                  ["cropY", messages.media.cropTop],
                  ["cropWidth", messages.media.cropWidth],
                  ["cropHeight", messages.media.cropHeight],
                ] as const
              ).map(([key, label]) => (
                <input
                  key={key}
                  type="number"
                  className="w-14"
                  aria-label={label}
                  value={typeof node.attrs[key] === "number" ? String(node.attrs[key]) : ""}
                  onChange={(event) => {
                    const value = event.target.value;
                    updateAttributes({ [key]: value === "" ? null : Number(value) });
                  }}
                />
              ))}
            </div>
          ) : null}

          {editable && selected && (
            <>
              <button
                type="button"
                aria-label={messages.media.resizeImage}
                onPointerDown={(event) => startResize(event, "left")}
                className="absolute top-1/2 left-0 z-10 size-3 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-background bg-ring shadow"
              />
              <button
                type="button"
                aria-label={messages.media.resizeImage}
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
