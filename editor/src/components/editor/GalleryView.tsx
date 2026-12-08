"use client";

import { useEffect, useId, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { NodeViewWrapper, useEditorState, type NodeViewProps } from "@tiptap/react";
import { ChevronLeft, ChevronRight, ImageOff, Images, Plus, Trash2, Upload, X } from "./icons";
import { useMessages } from "../../components/editor/messagesContext";
import { format, type Messages } from "../../editor-core/i18n/messages";
import { acceptForKind, formatFileSize, validateUploadFile } from "../../lib/mediaUpload";
import { safeUrl, validateMediaUrl } from "../../lib/mediaUrl";
import { cn } from "@/lib/utils";
import { useDirection } from "./useDirection";
import { MediaUrlFields } from "./MediaUrlFields";
import type { GalleryImage } from "./gallery";
import { Button, DialogClose, DialogDescription, DialogTitle, EditorDialog, EditorPopover, Input, TriggerButton, buttonVariants } from "./kit";

/** Data URLs live in the document, so keep each file small. */
const GALLERY_FILE_MAX = 2 * 1024 * 1024;

function imagesOf(value: unknown): GalleryImage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object" || !("src" in entry) || typeof entry.src !== "string") return [];
    if (!entry.src.startsWith("blob:") && !safeUrl(entry.src)) return [];
    return [{ src: entry.src, alt: "alt" in entry && typeof entry.alt === "string" ? entry.alt : "" }];
  });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("read"));
    reader.readAsDataURL(file);
  });
}

/** Keep ProseMirror from treating a control click as a selection or a drag. */
function holdEditor(event: MouseEvent) {
  event.preventDefault();
  event.stopPropagation();
}

function stopEditor(event: { stopPropagation(): void }) {
  event.stopPropagation();
}

/**
 * Image gallery: a cropped grid, reorder and remove on each tile, and a
 * lightbox. New images come from a file or a URL.
 */
export function GalleryView({ node, editor, selected, getPos, updateAttributes }: NodeViewProps) {
  const messages = useMessages(editor).media;
  const dir = useDirection(editor);
  const images = imagesOf(node.attrs.images);
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable,
  });
  const [open, setOpen] = useState<number | null>(null);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (open == null) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keeps the open image in range after images are removed
    if (images.length === 0) setOpen(null);
    else if (open >= images.length) setOpen(images.length - 1);
  }, [images.length, open]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- selecting an empty gallery opens its add menu
    if (images.length === 0 && selected && editable) setAddOpen(true);
  }, [images.length, selected, editable]);

  // A file read or an alt edit can finish after the gallery was deleted (by a collaborator, or
  // undo); there is nothing to write to then.
  const write = (next: GalleryImage[]) => {
    if (editor.isDestroyed || typeof getPos() !== "number") return;
    updateAttributes({ images: next });
  };

  /**
   * The images in the document now. A file read or an alt edit finishes after
   * this render, by which time another drop, a remove, or a collaborator may
   * have changed the list, so writes build on this rather than on `images`.
   */
  const currentImages = (): GalleryImage[] => {
    const pos = getPos();
    const live = typeof pos === "number" ? editor.state.doc.nodeAt(pos) : null;
    return live?.type === node.type ? imagesOf(live.attrs.images) : images;
  };

  const setAlt = (index: number, src: string, alt: string) => {
    const list = currentImages();
    // The image may have moved while the field was open.
    const at = list[index]?.src === src ? index : list.findIndex((image) => image.src === src);
    if (at < 0 || list[at]!.alt === alt) return;
    write(list.map((image, imageIndex) => (imageIndex === at ? { ...image, alt } : image)));
  };

  const move = (from: number, to: number) => {
    const pos = getPos();
    if (typeof pos !== "number") return;
    editor.commands.moveGalleryImage(pos, from, to);
  };

  const remove = (index: number) => {
    write(images.filter((_, imageIndex) => imageIndex !== index));
    setOpen((current) => {
      if (current == null) return null;
      if (images.length <= 1) return null;
      if (current > index) return current - 1;
      return Math.min(current, images.length - 2);
    });
  };

  const addImages = (incoming: GalleryImage[]) => {
    if (incoming.length === 0) return;
    write([...currentImages(), ...incoming]);
  };

  const addFiles = async (files: File[]) => {
    const incoming: GalleryImage[] = [];
    let error: string | null = null;
    for (const file of files) {
      if (validateUploadFile("image", file)) {
        error ??= messages.chooseKind.image;
        continue;
      }
      if (file.size > GALLERY_FILE_MAX) {
        error ??= format(messages.refusedSize, { size: formatFileSize(GALLERY_FILE_MAX) });
        continue;
      }
      try {
        const src = await readAsDataUrl(file);
        if (!safeUrl(src)) {
          error ??= messages.chooseKind.image;
          continue;
        }
        const alt = file.name.replace(/\.[^.]+$/, "");
        incoming.push({ src, alt });
      } catch {
        error ??= messages.loadFailed.image;
      }
    }
    addImages(incoming);
    setNotice(error);
    if (error) setAddOpen(true);
    return error;
  };

  const setAddOpenCleared = (next: boolean) => {
    setAddOpen(next);
    if (!next) setNotice(null);
  };

  const step = (delta: number) => {
    setOpen((current) => {
      if (current == null || images.length < 2) return current;
      const direction = dir === "rtl" ? -delta : delta;
      return (current + direction + images.length) % images.length;
    });
  };

  const onLightboxKey = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  };

  const onDragOver = (event: DragEvent) => {
    if (!editable || ![...event.dataTransfer.types].includes("Files")) return;
    event.preventDefault();
    event.stopPropagation();
    setDragging(true);
  };

  const onDrop = (event: DragEvent) => {
    if (!editable) return;
    const files = [...event.dataTransfer.files];
    if (files.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    void addFiles(files);
  };

  const current = open == null ? null : images[open];
  const cells = images.length + (editable ? 1 : 0);
  const columns = cells <= 1 ? "grid-cols-1" : cells === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3";

  return (
    <NodeViewWrapper
      className={cn(
        "gallery my-1 rounded-lg",
        selected && "ring-2 ring-ring ring-offset-2",
        dragging && "ring-2 ring-ring",
      )}
      data-gallery=""
      onDragOver={onDragOver}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      {images.length === 0 ? (
        editable ? (
          <AddImages
            open={addOpen}
            onOpenChange={setAddOpenCleared}
            notice={notice}
            messages={messages}
            onAddUrl={(src) => addImages([{ src, alt: "" }])}
            onAddFiles={addFiles}
            empty
          />
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-3 py-6 text-sm text-muted-foreground">
            <Images className="size-4" />
            {messages.galleryNone}
          </div>
        )
      ) : (
        <div className={cn("grid gap-2", columns)}>
          {images.map((image, index) => (
            <div key={`${image.src}-${index}`} className="group relative aspect-[4/3] overflow-hidden rounded-lg bg-muted">
              <button
                type="button"
                className="absolute inset-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                aria-label={image.alt || messages.lightbox}
                onMouseDown={holdEditor}
                onClick={() => setOpen(index)}
              >
                {failed.has(image.src) ? (
                  <span className="flex size-full flex-col items-center justify-center gap-1 px-2 text-center text-xs text-muted-foreground">
                    <ImageOff className="size-4" />
                    {messages.loadFailed.image}
                  </span>
                ) : (
                  <img
                    src={image.src}
                    alt={image.alt}
                    draggable={false}
                    className="size-full object-cover transition-[filter] duration-150 group-hover:brightness-95"
                    onError={() => setFailed((currentFailed) => new Set(currentFailed).add(image.src))}
                  />
                )}
              </button>
              {editable ? (
                <div
                  data-export="hide"
                  className={cn(
                    "pointer-events-none absolute inset-x-1 top-1 z-10 flex justify-end gap-0.5 opacity-0 transition-opacity group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100",
                    selected && "pointer-events-auto opacity-100",
                  )}
                >
                  <TileButton
                    label={messages.galleryMoveStart}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ChevronLeft className="rtl:rotate-180" />
                  </TileButton>
                  <TileButton
                    label={messages.galleryMoveEnd}
                    disabled={index === images.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ChevronRight className="rtl:rotate-180" />
                  </TileButton>
                  <TileButton label={messages.galleryRemove} onClick={() => remove(index)}>
                    <Trash2 />
                  </TileButton>
                </div>
              ) : null}
            </div>
          ))}
          {editable ? (
            <AddImages
              open={addOpen}
              onOpenChange={setAddOpenCleared}
              notice={notice}
              messages={messages}
              onAddUrl={(src) => addImages([{ src, alt: "" }])}
              onAddFiles={addFiles}
            />
          ) : null}
        </div>
      )}

      <EditorDialog
        open={current != null && open != null}
        onOpenChange={(next) => {
          if (!next) setOpen(null);
        }}
        showCloseButton={false}
        dir={dir}
        className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-3xl"
        onKeyDown={onLightboxKey}
        keepFocusOnClose
      >
        {current && open != null ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <DialogTitle className="sr-only">{messages.lightbox}</DialogTitle>
                <DialogDescription>
                  {format(messages.galleryPosition, { current: open + 1, total: images.length })}
                </DialogDescription>
              </div>
              <div className="flex items-center gap-1">
                {editable ? (
                  <button
                    type="button"
                    aria-label={messages.galleryRemove}
                    title={messages.galleryRemove}
                    onMouseDown={holdEditor}
                    onClick={() => remove(open)}
                    className="flex size-8 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted active:bg-accent"
                  >
                    <Trash2 className="size-4" />
                  </button>
                ) : null}
                <DialogClose
                  aria-label={messages.galleryClose}
                  className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                >
                  <X />
                </DialogClose>
              </div>
            </div>
            <div className="relative">
              <img
                src={current.src}
                alt={current.alt}
                className="max-h-[min(70vh,calc(100vh-14rem))] w-full rounded-md bg-muted object-contain"
              />
              {images.length > 1 ? (
                <>
                  <LightboxArrow side="start" label={messages.galleryPrevious} onClick={() => step(-1)} />
                  <LightboxArrow side="end" label={messages.galleryNext} onClick={() => step(1)} />
                </>
              ) : null}
            </div>
            {editable ? (
              <AltField
                key={`${open}-${current.src}`}
                alt={current.alt}
                label={messages.toolbar.alt}
                placeholder={messages.toolbar.altPlaceholder}
                onCommit={(alt) => setAlt(open, current.src, alt)}
              />
            ) : current.alt ? (
              <p className={CAPTION_CLASS}>{current.alt}</p>
            ) : null}
          </>
        ) : null}
      </EditorDialog>
    </NodeViewWrapper>
  );
}

function TileButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="icon-xs"
      aria-label={label}
      disabled={disabled}
      onMouseDown={holdEditor}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      {children}
    </Button>
  );
}

/** The lightbox caption: the image's alt text, bold and centred under the image. */
const CAPTION_CLASS = "text-center text-lg font-semibold text-foreground";

/** A round previous/next button over the side of the lightbox image. Mirrors in RTL. */
function LightboxArrow({ side, label, onClick }: { side: "start" | "end"; label: string; onClick: () => void }) {
  const Icon = side === "start" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={holdEditor}
      onClick={onClick}
      className={cn(
        "absolute top-1/2 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border bg-background/90 text-foreground shadow-md backdrop-blur-sm transition-colors hover:bg-background active:bg-muted",
        side === "start" ? "start-3" : "end-3",
      )}
    >
      <Icon className="size-5 rtl:rotate-180" />
    </button>
  );
}

function AltField({
  alt,
  label,
  placeholder,
  onCommit,
}: {
  alt: string;
  label: string;
  placeholder: string;
  onCommit: (alt: string) => void;
}) {
  // Saved on blur, and also when the field goes away unsaved: the arrows keep
  // focus here (they hold the mouse down) and Escape closes without a blur.
  const value = useRef(alt);
  const saved = useRef(alt);
  const commit = useRef(onCommit);
  // eslint-disable-next-line react-hooks/refs -- latest-value ref: written each render, read only in effects and event handlers
  commit.current = onCommit;
  useEffect(
    () => () => {
      if (value.current !== saved.current) commit.current(value.current);
    },
    [],
  );
  return (
    <Input
      aria-label={label}
      placeholder={placeholder}
      defaultValue={alt}
      // Reads as the caption; the border only shows on hover and focus, where it is editable.
      className={cn(CAPTION_CLASS, "h-auto border-transparent bg-transparent py-1 shadow-none hover:border-input focus-visible:border-input md:text-lg")}
      onMouseDown={stopEditor}
      onKeyDown={stopEditor}
      onChange={(event) => {
        value.current = event.target.value;
      }}
      onBlur={(event) => {
        saved.current = event.target.value;
        onCommit(event.target.value);
      }}
    />
  );
}

function AddImages({
  open,
  onOpenChange,
  notice,
  messages,
  onAddUrl,
  onAddFiles,
  empty = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notice: string | null;
  messages: Messages["media"];
  onAddUrl: (src: string) => void;
  onAddFiles: (files: File[]) => Promise<string | null>;
  empty?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [tab, setTab] = useState<"upload" | "link">("upload");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const shownError = error ?? notice;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- an upload notice switches to the tab that shows it
    if (notice) setTab("upload");
  }, [notice]);
  const [dragging, setDragging] = useState(false);

  const pick = async (files: File[]) => {
    const problem = await onAddFiles(files);
    setError(problem);
    if (!problem) onOpenChange(false);
    else onOpenChange(true);
  };

  const submitUrl = () => {
    const result = validateMediaUrl("image", url);
    if (!result.ok) {
      setError(messages.url[result.code]);
      return;
    }
    setError(null);
    setUrl("");
    onAddUrl(result.url);
    onOpenChange(false);
  };

  return (
    <EditorPopover
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setError(null);
      }}
      trigger={
        <TriggerButton
          type="button"
          data-export="hide"
          onMouseDown={holdEditor}
          className={
          empty
          ? "flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-3 py-8 text-sm text-muted-foreground transition-colors hover:bg-muted"
          : "flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border bg-muted/40 text-xs text-muted-foreground transition-colors hover:bg-muted"
          }
        >
          {empty ? <Images className="size-4" /> : <Plus className="size-4" />}
          {messages.galleryEmpty}
        </TriggerButton>
      }
      className="w-80 p-3"
      align="start"
      keepFocus
      onContentMouseDown={stopEditor}
      onContentKeyDown={stopEditor}
    >
      <div className="flex flex-col gap-3">
        <div role="tablist" className="flex gap-1 border-b border-border">
          {(["upload", "link"] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id);
                setError(null);
              }}
              className={cn(
                "-mb-px border-b-2 px-2 pb-1.5 text-sm transition-colors",
                tab === id
                  ? "border-primary font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {id === "upload" ? messages.tabs.upload : messages.tabs.embed}
            </button>
          ))}
        </div>
        {tab === "upload" ? (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              aria-describedby={shownError ? errorId : undefined}
              onClick={() => inputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setDragging(false);
                void pick([...event.dataTransfer.files]);
              }}
              className={cn(
                "flex flex-col items-center gap-1 rounded-md border border-dashed border-border px-3 py-6 text-sm text-muted-foreground transition-colors hover:bg-muted",
                dragging && "border-ring bg-muted",
              )}
            >
              <Upload className="size-4" />
              <span>{format(messages.dropZone, { file: messages.kinds.image.file })}</span>
            </button>
            <input
              ref={inputRef}
              type="file"
              hidden
              multiple
              accept={acceptForKind("image")}
              onChange={(event) => {
                void pick([...(event.target.files ?? [])]);
                event.target.value = "";
              }}
            />
          </div>
        ) : (
          <MediaUrlFields
            value={url}
            error={error}
            placeholder={messages.kinds.image.placeholder}
            submitLabel={messages.galleryAdd}
            kind="image"
            onChange={(value) => {
              setUrl(value);
              const result = validateMediaUrl("image", value);
              setError(value.trim() && !result.ok ? messages.url[result.code] : null);
            }}
            onSubmit={submitUrl}
          />
        )}
        {tab === "upload" && shownError ? (
          <p id={errorId} className="text-xs text-destructive" role="alert">
            {shownError}
          </p>
        ) : null}
      </div>
    </EditorPopover>
  );
}
