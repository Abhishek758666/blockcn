import { useEffect, useRef, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { useMessages } from "../../components/editor/messagesContext";
import { safeUrl } from "../../lib/mediaUrl";
import type { GalleryImage } from "./gallery";

function imagesOf(value: unknown): GalleryImage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object" || !("src" in entry) || typeof entry.src !== "string") return [];
    return [{ src: entry.src, alt: "alt" in entry && typeof entry.alt === "string" ? entry.alt : "" }];
  });
}

export function GalleryView({ node, editor, selected, getPos, updateAttributes }: NodeViewProps) {
  const messages = useMessages(editor);
  const images = imagesOf(node.attrs.images);
  const [open, setOpen] = useState<number | null>(null);
  const [url, setUrl] = useState("");

  const move = (from: number, to: number) => {
    const pos = getPos();
    if (typeof pos !== "number") return;
    editor.commands.moveGalleryImage(pos, from, to);
  };

  const add = () => {
    const src = url.trim();
    if (!src.startsWith("blob:") && !safeUrl(src)) return;
    updateAttributes({ images: [...images, { src, alt: "" }] });
    setUrl("");
  };

  const dialogRef = useRef<HTMLDialogElement>(null);
  const current = open == null ? null : images[open];
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [open]);

  return (
    <NodeViewWrapper className="gallery" data-gallery="">
      {images.length ? (
        <div className="grid grid-cols-2 gap-2">
          {images.map((image, index) => (
            <div key={`${image.src}-${index}`} className="relative">
              <button type="button" className="block w-full" aria-label={messages.media.lightbox} onClick={() => setOpen(index)}>
                <img src={image.src} alt={image.alt} className="h-32 w-full object-cover" />
              </button>
              {selected && editor.isEditable ? (
                <div className="absolute inset-x-1 bottom-1 flex justify-between" contentEditable={false}>
                  <button type="button" aria-label={messages.media.galleryMoveStart} disabled={index === 0} onClick={() => move(index, index - 1)}>
                    ‹
                  </button>
                  <button type="button" aria-label={messages.media.galleryMoveEnd} disabled={index === images.length - 1} onClick={() => move(index, index + 1)}>
                    ›
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      {selected && editor.isEditable ? (
        <form
          className="mt-2 flex gap-2"
          contentEditable={false}
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
        >
          <input aria-label={messages.media.galleryAdd} value={url} placeholder="https://" onChange={(event) => setUrl(event.target.value)} />
          <button type="submit">{messages.media.galleryAdd}</button>
        </form>
      ) : null}
      {current ? (
        <dialog
          ref={dialogRef}
          className="m-auto max-h-[80vh] max-w-[80vw]"
          aria-label={messages.media.lightbox}
          onClose={() => setOpen(null)}
        >
          <img src={current.src} alt={current.alt} className="max-h-[70vh] max-w-full" />
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" aria-label={messages.media.galleryPrevious} onClick={() => setOpen((value) => (value == null ? 0 : (value + images.length - 1) % images.length))}>
              ‹
            </button>
            <button type="button" aria-label={messages.media.galleryNext} onClick={() => setOpen((value) => (value == null ? 0 : (value + 1) % images.length))}>
              ›
            </button>
            <button type="button" aria-label={messages.media.galleryClose} onClick={() => setOpen(null)}>
              ×
            </button>
          </div>
        </dialog>
      ) : null}
    </NodeViewWrapper>
  );
}
