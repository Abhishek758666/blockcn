import { useEffect, useState } from "react";
import { NodeViewWrapper, useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { ExternalLink, File } from "lucide-react";
import { MediaUrlFields } from "@/components/editor/MediaUrlFields";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/editor/ui/popover";
import { fileNameFromUrl, validateMediaUrl } from "@/lib/mediaUrl";

type MediaAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<MediaAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

/**
 * File block NodeView: empty-state URL embed and a downloadable file card.
 */
export function FileBlockView({
  node,
  updateAttributes,
  selected,
  editor,
}: ReactNodeViewProps) {
  const src = node.attrs.src as string | null;
  const name = (node.attrs.name as string | null) ?? null;
  const align = (node.attrs.align as MediaAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const [draftUrl, setDraftUrl] = useState(src ?? "");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable,
  });
  const displayName = name || (src ? fileNameFromUrl(src) : "");

  useEffect(() => {
    setDraftUrl(src ?? "");
  }, [src]);

  useEffect(() => {
    if (!src && selected && editable) setOpen(true);
  }, [src, selected, editable]);

  const applyUrl = () => {
    const result = validateMediaUrl("file", draftUrl);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    updateAttributes({ src: result.url, name: fileNameFromUrl(result.url) });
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
              <File className="size-4" />
              Add a file
            </PopoverTrigger>
          <PopoverContent
            className="w-72 p-3"
            align="start"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            <div className="flex flex-col gap-3">
              <p className="text-sm font-medium">Embed file from URL</p>
              <MediaUrlFields
                value={draftUrl}
                error={error}
                placeholder="https://example.com/document.pdf"
                submitLabel="Embed file"
                kind="file"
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
      className="file-block my-1 w-full max-w-full"
    >
      <div className={`flex w-full max-w-full ${ALIGN_CLASS[align]}`}>
        <div
          className={`flex w-full max-w-xl items-center gap-3 rounded-md border border-border p-2 ${
            selected ? "ring-2 ring-ring ring-offset-2" : ""
          }`}
          style={{
            backgroundColor: background ?? undefined,
          }}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted">
            <File className="size-4" />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium">
            {displayName}
          </span>
          <a
            href={src}
            target="_blank"
            rel="noreferrer"
            aria-label="Open file"
            onMouseDown={(event) => event.stopPropagation()}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-sm hover:bg-muted"
          >
            <ExternalLink className="size-4" />
          </a>
        </div>
      </div>
    </NodeViewWrapper>
  );
}
