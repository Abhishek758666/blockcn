import { useId, useState, type FormEvent } from "react";
import { NodeViewWrapper, useEditorState, type ReactNodeViewProps } from "@tiptap/react";
import { useMessages } from "../../components/editor/messagesContext";
import { format } from "../../editor-core/i18n/messages";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { allowedEmbedSrc } from "../../lib/mediaUrl";
import { LazyMount } from "../../components/editor/LazyMount";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * Iframe for a URL on the add-on's domain allowlist. With no URL, or one the
 * allowlist rejects, an editable block shows a field to enter one.
 */
export function EmbedFrameView({ node, editor, updateAttributes }: ReactNodeViewProps) {
  const messages = useMessages(editor);
  const src = typeof node.attrs.src === "string" ? node.attrs.src : "";
  const extension = editor.extensionManager.extensions.find((item) => item.name === "embedFrame");
  const allowlist = (extension?.options as { allowlist?: string[] } | undefined)?.allowlist ?? [];
  const allowed = src ? allowedEmbedSrc(src, allowlist) : null;
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable && !isEditorLocked(current),
  });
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
      ) : editable ? (
        <EmbedUrlForm
          initial={src}
          allowlist={allowlist}
          messages={messages.media.embedFrame}
          onSubmit={(url) => updateAttributes({ src: url })}
        />
      ) : (
        <p className="rounded-md border border-border px-3 py-2 text-sm text-muted-foreground">
          {src ? messages.media.embedFrame.blocked : messages.media.embedFrame.empty}
          {src ? <span className="mt-1 block truncate">{src}</span> : null}
        </p>
      )}
    </NodeViewWrapper>
  );
}

type EmbedMessages = ReturnType<typeof useMessages>["media"]["embedFrame"];

/** The URL field of an empty or blocked embed. Only an allowlisted https URL is accepted. */
function EmbedUrlForm({
  initial,
  allowlist,
  messages,
  onSubmit,
}: {
  initial: string;
  allowlist: string[];
  messages: EmbedMessages;
  onSubmit: (url: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(initial ? messages.blocked : null);
  const hintId = useId();
  const errorId = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const url = value.trim();
    if (!url) return;
    const safe = allowedEmbedSrc(url, allowlist);
    if (!safe) {
      setError(messages.blocked);
      return;
    }
    onSubmit(safe);
  };

  return (
    <form
      className="flex flex-col gap-2 rounded-md border border-dashed border-border bg-muted/40 p-3"
      onSubmit={submit}
    >
      <p className="text-sm text-muted-foreground">{messages.empty}</p>
      <div className="flex gap-2">
        <Input
          aria-label={messages.field}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${hintId} ${errorId}` : hintId}
          placeholder={messages.placeholder}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          className="bg-background"
        />
        <Button type="submit" size="sm" className="h-9" disabled={!value.trim()}>
          {messages.submit}
        </Button>
      </div>
      {error ? (
        <p id={errorId} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <p id={hintId} className="text-xs text-muted-foreground">
        {allowlist.length ? format(messages.allowed, { sites: allowlist.join(", ") }) : messages.noneAllowed}
      </p>
    </form>
  );
}
