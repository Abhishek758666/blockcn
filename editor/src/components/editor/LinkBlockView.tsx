"use client";

import { useEffect, useState } from "react";
import { useMessages } from "../../components/editor/messagesContext";
import { NodeViewWrapper, useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { ExternalLink, Link2 } from "./icons";
import { MediaUrlFields } from "./MediaUrlFields";
import { hostnameFromUrl, validateMediaUrl } from "../../lib/mediaUrl";
import { EditorPopover, TriggerButton } from "./kit";

type MediaAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<MediaAlign, string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

/**
 * Link/bookmark block: empty-state URL embed and a clickable URL card.
 */
export function LinkBlockView({
  node,
  updateAttributes,
  selected,
  editor,
}: ReactNodeViewProps) {
  const messages = useMessages(editor);
  const src = node.attrs.src as string | null;
  const align = (node.attrs.align as MediaAlign | null) ?? "center";
  const background = (node.attrs.background as string | null) ?? null;
  const [draftUrl, setDraftUrl] = useState(src ?? "");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable,
  });
  const host = src ? hostnameFromUrl(src) : "";

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL field follows the block's src
    setDraftUrl(src ?? "");
  }, [src]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- selecting an empty link block opens its URL field
    if (!src && selected && editable) setOpen(true);
  }, [src, selected, editable]);

  const applyUrl = () => {
    const result = validateMediaUrl("link", draftUrl);
    if (!result.ok) {
      setError(messages.media.url[result.code]);
      return;
    }
    setError(null);
    updateAttributes({ src: result.url });
    setOpen(false);
  };

  if (!src) {
    return (
      <NodeViewWrapper as="div" contentEditable={false} className="my-1 w-full">
        <EditorPopover
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) setError(null);
          }}
          trigger={
            <TriggerButton
              type="button"
              disabled={!editable}
              onMouseDown={(event) => event.preventDefault()}
              className="flex w-full items-center gap-2 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted disabled:pointer-events-none"
            >
              <Link2 className="size-4" />
              {messages.media.kinds.link.add}
            </TriggerButton>
          }
          className="w-72 p-3"
          align="start"
          keepFocus
        >
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium">{messages.media.embedLinkTitle}</p>
            <MediaUrlFields
              value={draftUrl}
              error={error}
              placeholder={messages.media.kinds.link.placeholder}
              submitLabel={messages.media.tabs.embed}
              kind="link"
              onChange={(value) => {
                setDraftUrl(value);
                setError(null);
              }}
              onSubmit={applyUrl}
            />
          </div>
        </EditorPopover>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper
      as="div"
      contentEditable={false}
      className="link-block my-1 w-full max-w-full"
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
            <Link2 className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{host}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {src}
            </span>
          </span>
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={messages.media.openLink}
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
