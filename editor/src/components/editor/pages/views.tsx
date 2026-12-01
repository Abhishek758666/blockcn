"use client";

import type { Editor } from "@tiptap/core";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useMessages } from "../../../components/editor/messagesContext";
import { format } from "../../../editor-core/i18n/messages";
import { safeUrl } from "../../../lib/mediaUrl";

const buttonClass =
  "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function openPage(editor: Editor, id: string) {
  if (!id) return;
  editor.storage.pages?.onNavigate?.(id);
}

function PageIcon({ icon }: { icon: string }) {
  // Only an http(s) URL is an image. safeUrl alone also passes scheme-less
  // text as a relative URL, which turned an emoji into a broken <img>.
  const url = /^https?:\/\//i.test(icon.trim()) ? safeUrl(icon) : null;
  if (url) return <img src={url} alt="" className="size-4 rounded-sm" />;
  const text = icon.trim();
  if (!text || text.length > 8) return null;
  return (
    <span aria-hidden="true" translate="no">
      {text}
    </span>
  );
}

function pageLabel(title: string, missing: boolean, open: string, missingNamed: string, untitled: string, missingLabel: string) {
  if (missing) return title ? format(missingNamed, { title }) : missingLabel;
  return format(open, { title: title || untitled });
}

function PageBody({ node, editor, block }: ReactNodeViewProps & { block?: boolean }) {
  const messages = useMessages(editor);
  const title = String(node.attrs.title ?? "");
  const missing = Boolean(node.attrs.missing);
  const label = pageLabel(
    title,
    missing,
    messages.pages.open,
    messages.pages.missingNamed,
    messages.pages.untitled,
    messages.pages.missing,
  );
  return (
    <button
      type="button"
      aria-label={label}
      data-missing={missing ? "" : undefined}
      className={
        block
          ? `${buttonClass} flex w-full items-center gap-2 border border-border p-3 text-start ${missing ? "opacity-70" : ""}`
          : `${buttonClass} inline-flex items-center gap-1 bg-muted px-1 align-baseline text-sm ${missing ? "opacity-70" : ""}`
      }
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => openPage(editor, String(node.attrs.id ?? ""))}
    >
      <PageIcon icon={String(node.attrs.icon ?? "")} />
      <span data-i18n-ignore="" translate="no">
        {title || (missing ? messages.pages.missing : messages.pages.untitled)}
      </span>
      {missing && title ? <span className="text-muted-foreground">{messages.pages.missing}</span> : null}
    </button>
  );
}

export function PageMentionView(props: ReactNodeViewProps) {
  return (
    <NodeViewWrapper as="span" className="inline-flex align-baseline" data-page-mention="">
      <PageBody {...props} />
    </NodeViewWrapper>
  );
}

export function PageLinkView(props: ReactNodeViewProps) {
  return (
    <NodeViewWrapper className="my-2" data-page-link="">
      <PageBody {...props} block />
    </NodeViewWrapper>
  );
}
