import { useSyncExternalStore } from "react";
import type { Editor } from "@tiptap/core";
import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/editor/ui/button";
import { getUploadManager, type UploadNotice } from "@/components/editor/mediaUpload";
import { useMessages } from "@/editor-core/i18n/context";
import { format } from "@/editor-core/i18n/messages";

const EMPTY: UploadNotice[] = [];
const noopSubscribe = () => () => {};

/** Lists at most this many file names in a notice, then "and N more". */
const MAX_NAMES = 3;

function fileList(names: string[], andMore: string): string {
  if (names.length <= MAX_NAMES) return names.join(", ");
  return format(andMore, { names: names.slice(0, MAX_NAMES).join(", "), count: names.length - MAX_NAMES });
}

/**
 * Files refused before they became blocks (pasted or dropped into a shared
 * document without an upload endpoint, or failing `accept` / `maxSize`). One
 * dismissible alert per paste or drop, naming the files.
 */
export function MediaUploadNotices({ editor }: { editor: Editor | null }) {
  const manager = editor ? getUploadManager(editor) : null;
  const messages = useMessages(editor);
  const notices = useSyncExternalStore(manager?.subscribe ?? noopSubscribe, manager?.getNotices ?? (() => EMPTY));
  if (!manager || !notices.length) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-2">
      {notices.map((notice) => (
        <div
          key={notice.id}
          role="alert"
          className="pointer-events-auto flex w-full max-w-md items-start gap-2 rounded-md border border-destructive/40 bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1">
            <p>{notice.message}</p>
            {notice.fileNames.length ? (
              <p className="truncate text-xs text-muted-foreground">{fileList(notice.fileNames, messages.media.andMore)}</p>
            ) : null}
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="size-7 p-0"
            aria-label={messages.notices.dismiss}
            onClick={() => manager.dismissNotice(notice.id)}
          >
            <X className="size-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}
