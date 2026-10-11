import { useEffect, useState } from "react";
import { NodeViewWrapper, useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { AudioLines } from "lucide-react";
import { MediaUrlFields } from "@/components/editor/MediaUrlFields";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/editor/ui/popover";
import { validateMediaUrl } from "@/lib/mediaUrl";

type MediaAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<MediaAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

/**
 * Audio block NodeView: empty-state URL embed and a native audio player.
 */
export function AudioBlockView({
  node,
  updateAttributes,
  selected,
  editor,
}: ReactNodeViewProps) {
  const src = node.attrs.src as string | null;
  const align = (node.attrs.align as MediaAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const [draftUrl, setDraftUrl] = useState(src ?? "");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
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
    const result = validateMediaUrl("audio", draftUrl);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    updateAttributes({ src: result.url });
    setOpen(false);
  };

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
              <AudioLines className="size-4" />
              Add audio
            </PopoverTrigger>
          <PopoverContent
            className="w-72 p-3"
            align="start"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            <div className="flex flex-col gap-3">
              <p className="text-sm font-medium">Embed audio from URL</p>
              <MediaUrlFields
                value={draftUrl}
                error={error}
                placeholder="https://example.com/audio.mp3"
                submitLabel="Embed audio"
                kind="audio"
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
      className="audio-block my-1 w-full max-w-full"
    >
      <div className={`flex w-full max-w-full ${ALIGN_CLASS[align]}`}>
        <div
          className={`w-full max-w-xl rounded-md p-2 ${
            selected ? "ring-2 ring-ring ring-offset-2" : ""
          }`}
          style={{
            backgroundColor: background ?? undefined,
          }}
        >
          <audio
            src={src}
            controls
            preload="metadata"
            className="block w-full"
            onError={() => setLoadError(true)}
            onLoadedData={() => setLoadError(false)}
          />
          {loadError ? (
            <p className="mt-2 text-xs text-destructive" role="alert">
              Couldn’t load this audio. Check the URL.
            </p>
          ) : null}
        </div>
      </div>
    </NodeViewWrapper>
  );
}
