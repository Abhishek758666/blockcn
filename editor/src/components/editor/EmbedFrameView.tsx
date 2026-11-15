import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useMessages } from "../../components/editor/messagesContext";
import { allowedEmbedSrc } from "../../lib/mediaUrl";
import { LazyMount } from "../../components/editor/LazyMount";

/** Iframe for a URL on the add-on's domain allowlist. Anything else stays text. */
export function EmbedFrameView({ node, editor }: ReactNodeViewProps) {
  const messages = useMessages(editor);
  const src = typeof node.attrs.src === "string" ? node.attrs.src : "";
  const extension = editor.extensionManager.extensions.find((item) => item.name === "embedFrame");
  const allowlist = (extension?.options as { allowlist?: string[] } | undefined)?.allowlist ?? [];
  const allowed = src ? allowedEmbedSrc(src, allowlist) : null;
  return (
    <NodeViewWrapper as="div" contentEditable={false} className="embed-frame my-2" data-embed-frame="">
      {allowed ? (
        <LazyMount
          className="aspect-video w-full"
          placeholder={<div className="size-full rounded-md border border-border bg-muted" />}
        >
          <iframe
            src={allowed}
            title={messages.media.embedFrame.title}
            className="size-full rounded-md border border-border"
            sandbox="allow-scripts allow-presentation allow-popups"
            referrerPolicy="no-referrer"
          />
        </LazyMount>
      ) : (
        <p className="rounded-md border border-border px-3 py-2 text-sm text-muted-foreground">
          {src ? messages.media.embedFrame.blocked : messages.media.embedFrame.empty}
          {src ? <span className="mt-1 block truncate">{src}</span> : null}
        </p>
      )}
    </NodeViewWrapper>
  );
}
