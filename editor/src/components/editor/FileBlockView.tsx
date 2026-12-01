"use client";

import { useMessages } from "../../components/editor/messagesContext";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { ExternalLink, File } from "lucide-react";
import { MediaEmptyState } from "./MediaEmptyState";
import { fileNameFromUrl, isPdfFile, safeUrl } from "../../lib/mediaUrl";
import { formatFileSize } from "../../lib/mediaUpload";
import { LazyMount } from "../../components/editor/LazyMount";

type MediaAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<MediaAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

/**
 * File block NodeView: empty-state upload / URL embed and a downloadable
 * file card.
 */
export function FileBlockView({
  node,
  updateAttributes,
  selected,
  editor,
  getPos,
}: ReactNodeViewProps) {
  const messages = useMessages(editor);
  const src = node.attrs.src as string | null;
  const name = (node.attrs.name as string | null) ?? null;
  const align = (node.attrs.align as MediaAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const size = (node.attrs.size as number | null) ?? null;
  const displayName = name || (src ? fileNameFromUrl(src) : "");
  const mime = (node.attrs.mimeType as string | null) ?? null;
  const pdfSrc = src && isPdfFile(name, mime, src) ? safeUrl(src) : null;

  if (!src) {
    return (
      <NodeViewWrapper as="div" contentEditable={false} className="my-1 w-full">
        <MediaEmptyState
          editor={editor}
          kind="file"
          icon={File}
          label={messages.media.kinds.file.add}
          noun={messages.media.kinds.file.noun}
          fileLabel={messages.media.kinds.file.file}
          placeholder={messages.media.kinds.file.placeholder}
          selected={selected}
          uploadAttrs={node.attrs}
          getPos={getPos}
          onEmbed={(url) =>
            updateAttributes({
              src: url,
              name: fileNameFromUrl(url),
              size: null,
              mimeType: null,
            })
          }
        />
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
          className={`flex w-full items-center gap-3 rounded-md border border-border p-2 ${
            selected ? "ring-2 ring-ring ring-offset-2" : ""
          }`}
          style={{
            backgroundColor: background ?? undefined,
          }}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted">
            <File className="size-4" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium">{displayName}</span>
            {size ? (
              <span className="text-xs text-muted-foreground">
                {formatFileSize(size)}
              </span>
            ) : null}
          </span>
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={messages.media.openFile}
            onMouseDown={(event) => event.stopPropagation()}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-sm hover:bg-muted"
          >
            <ExternalLink className="size-4" />
          </a>
        </div>
      </div>
      {pdfSrc ? (
        <LazyMount
          className="mt-2 h-96 w-full"
          placeholder={<div className="size-full rounded-md border border-border bg-muted" />}
        >
          <iframe
            src={pdfSrc}
            title={messages.media.pdfPreview}
            sandbox="allow-popups allow-downloads"
            referrerPolicy="no-referrer"
            className="size-full rounded-md border border-border"
          />
        </LazyMount>
      ) : null}
    </NodeViewWrapper>
  );
}
