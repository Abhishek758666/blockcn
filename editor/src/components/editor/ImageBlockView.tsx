import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMessages } from "../../components/editor/messagesContext";
import { NodeViewWrapper, useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { Ellipsis, ImageIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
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
  const [laidOut, setLaidOut] = useState<{ width: number; height: number } | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable,
  });

  useEffect(() => {
    setLoadError(false);
    setLaidOut(null);
  }, [src]);

  const quarter = rotate % 180 === 90;
  const displayWidth = liveWidth ?? width ?? undefined;

  useLayoutEffect(() => {
    const img = imgRef.current;
    if (!img || img.offsetWidth === 0 || img.offsetHeight === 0) return;
    const nextWidth = img.offsetWidth;
    const nextHeight = img.offsetHeight;
    setLaidOut((current) =>
      current?.width === nextWidth && current.height === nextHeight ? current : { width: nextWidth, height: nextHeight },
    );
  }, [displayWidth, src, rotate, liveWidth, loadedSrc]);

  const startResize = (event: React.PointerEvent, corner: "left" | "right") => {
    if (!editable || !imgRef.current) return;
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startWidth = imgRef.current.offsetWidth;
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
          className={`image-frame relative w-fit max-w-full rounded-md p-2 ${
            selected ? "is-selected ring-2 ring-ring ring-offset-2" : ""
          }`}
          style={{
            backgroundColor: background ?? undefined,
          }}
        >
          <LazyMount
            className={quarter && laidOut ? "relative block" : "block max-w-full"}
            style={quarter && laidOut ? { width: laidOut.height, height: laidOut.width } : undefined}
            placeholder={
              <div
                className="block max-w-full rounded-md bg-muted"
                style={{
                  width: quarter && laidOut ? laidOut.height : (displayWidth ?? 320),
                  height: quarter && laidOut ? laidOut.width : 180,
                }}
              />
            }
          >
            <img
              ref={imgRef}
              src={src}
              alt={alt}
              draggable={false}
              className="block h-auto rounded-md"
              style={{
                width: displayWidth ?? (quarter && laidOut ? laidOut.width : "auto"),
                maxWidth: quarter && laidOut ? "none" : "100%",
                ...frame,
                ...(quarter && laidOut
                  ? {
                      position: "absolute",
                      left: "50%",
                      top: "50%",
                      transform: `translate(-50%, -50%) rotate(${rotate}deg)`,
                    }
                  : null),
              }}
              onError={() => setLoadError(true)}
              onLoad={() => {
                setLoadError(false);
                setLoadedSrc(src);
              }}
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

          {editable ? (
            <div className="image-toolbar" contentEditable={false}>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  type="button"
                  className="image-menu"
                  aria-label={messages.media.menu}
                  onMouseDown={(event) => event.preventDefault()}
                >
                  <Ellipsis aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => updateAttributes({ rotate: (rotate + 90) % 360 })}>
                    {messages.media.rotate}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : null}

          {editable && selected ? (
            <div className="mt-2 flex w-0 min-w-full flex-wrap items-center gap-1" contentEditable={false}>
              {(
                [
                  ["cropX", messages.media.cropStart, messages.media.cropStartPlaceholder],
                  ["cropY", messages.media.cropTop, messages.media.cropTopPlaceholder],
                  ["cropWidth", messages.media.cropWidth, messages.media.cropWidthPlaceholder],
                  ["cropHeight", messages.media.cropHeight, messages.media.cropHeightPlaceholder],
                ] as const
              ).map(([key, label, placeholder]) => (
                <input
                  key={key}
                  type="number"
                  className="w-28 min-w-0 max-w-full text-xs"
                  aria-label={label}
                  placeholder={placeholder}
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
