import { useSyncExternalStore } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorContext } from "../../components/editor/editorContext";
import { useMessages } from "../../components/editor/messagesContext";
import {
  convertMarkdownPaste,
  dismissMarkdownPaste,
  getMarkdownPastePrompt,
  subscribeMarkdownPaste,
} from "../../editor-core/paste/markdownPaste";
import { Button } from "@/components/ui/button";

/**
 * Offers to convert an ambiguous Markdown paste. The live region stays mounted
 * so the announcement is a text change, not a region that appears already filled.
 */
export function MarkdownPasteNotice({ editor: editorProp }: { editor?: Editor | null } = {}) {
  const editor = useEditorContext(editorProp ?? undefined);
  const messages = useMessages(editor);
  const prompt = useSyncExternalStore(
    (listener) => subscribeMarkdownPaste(editor, listener),
    () => getMarkdownPastePrompt(editor),
    () => null,
  );

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-markdown-paste-live="">
        {prompt ? messages.paste.ambiguous : ""}
      </div>
      {prompt ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-2">
          <div className="pointer-events-auto flex max-w-md flex-wrap items-center gap-2 rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
            <p className="min-w-0 flex-1">{messages.paste.ambiguous}</p>
            <Button type="button" size="sm" onClick={() => convertMarkdownPaste(editor)}>
              {messages.paste.asMarkdown}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => dismissMarkdownPaste(editor)}>
              {messages.notices.dismiss}
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
