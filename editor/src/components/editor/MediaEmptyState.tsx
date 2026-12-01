import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { AlertCircle, Loader2, Upload, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { MediaUrlFields } from "./MediaUrlFields";
import { getUploadManager, type PlaceholderStatus, type UploadTask } from "./mediaUpload";
import { useMessages } from "../../components/editor/messagesContext";
import { format, type Messages } from "../../editor-core/i18n/messages";
import { acceptForKind, validateUploadFile } from "../../lib/mediaUpload";
import { validateMediaUrl, type MediaKind } from "../../lib/mediaUrl";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => {};

/** How often a foreign placeholder re-checks its timeout. */
const FOREIGN_RECHECK_MS = 15_000;

/**
 * The block's placeholder status (see `PlaceholderStatus`), re-rendering on
 * progress, when collaborators come and go, and when a foreign upload times out.
 */
function usePlaceholderStatus(editor: Editor, attrs: Record<string, unknown>): PlaceholderStatus {
  const manager = getUploadManager(editor);
  const [now, setNow] = useState(() => Date.now());
  // Snapshot primitives/stable refs so useSyncExternalStore doesn't loop.
  const task = useSyncExternalStore(manager?.subscribe ?? noopSubscribe, () =>
    manager?.get(attrs.uploadId as string | null),
  );
  const kind = useSyncExternalStore(
    manager?.subscribe ?? noopSubscribe,
    () => manager?.placeholderStatus(attrs, now).kind ?? "none",
  );
  useEffect(() => {
    if (kind !== "foreign") return;
    const timer = window.setInterval(() => setNow(Date.now()), FOREIGN_RECHECK_MS);
    return () => window.clearInterval(timer);
  }, [kind]);
  if (task) return { kind: "local", task };
  return kind === "local" ? { kind: "stale" } : { kind };
}

const BOX_CLASS =
  "flex w-full items-center gap-2 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground";

/** Progress, cancel, and error/retry for a block whose file is uploading. */
function MediaUploadStatus({ editor, task }: { editor: Editor; task: UploadTask }) {
  const manager = getUploadManager(editor);
  const messages = useMessages(editor).media;
  const name = { name: task.file.name };
  const failed = task.status === "error";
  const bucket = Math.floor(task.progress / 25) * 25;
  const [spoken, setSpoken] = useState("");
  useEffect(() => {
    setSpoken(failed ? "" : format(messages.uploadingProgress, { name: task.file.name, progress: bucket }));
  }, [failed, bucket, messages, task.file.name]);

  return (
    <div className={cn(BOX_CLASS, "flex-col items-stretch gap-2")}>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {spoken}
      </div>
      <div className="flex items-center gap-2">
        {failed ? (
          <AlertCircle className="size-4 shrink-0 text-destructive" />
        ) : (
          <Upload className="size-4 shrink-0" />
        )}
        <span className="min-w-0 flex-1 truncate">
          {failed ? format(messages.uploadFailed, name) : format(messages.uploading, name)}
        </span>
        {!failed ? <span className="tabular-nums">{task.progress}%</span> : null}
        {failed ? (
          <>
            <Button
              size="sm"
              variant="outline"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => manager?.retry(task.id)}
            >
              {messages.retry}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => manager?.cancel(task.id)}
            >
              {task.removeOnError ? messages.remove : messages.dismiss}
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            className="size-8 p-0"
            aria-label={messages.cancelUpload}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => manager?.cancel(task.id)}
          >
            <X className="size-4" />
          </Button>
        )}
      </div>
      {failed ? (
        <p className="text-xs text-destructive" role="alert">
          {task.error}
        </p>
      ) : (
        <div
          className="h-1 overflow-hidden rounded-full bg-border"
          role="progressbar"
          aria-label={format(messages.uploadingLabel, name)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={task.progress}
        >
          <div
            className="h-full bg-primary transition-[width]"
            style={{ width: `${task.progress}%` }}
          />
        </div>
      )}
    </div>
  );
}

interface MediaFileFieldsProps {
  kind: MediaKind;
  label: string;
  messages: Messages["media"];
  onFile: (file: File) => void;
  /** Extra checks (the upload's type/size limits); returns an error or null. */
  validate?: (file: File) => string | null;
}

/** File input + drop zone used by the Upload tab. */
function MediaFileFields({ kind, label, messages, onFile, validate }: MediaFileFieldsProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const pick = (file: File | undefined) => {
    if (!file) return;
    const kindProblem = validateUploadFile(kind, file) ? messages.chooseKind[kind] : null;
    const problem = kindProblem ?? validate?.(file) ?? null;
    setError(problem);
    if (!problem) onFile(file);
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-describedby={error ? errorId : undefined}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          pick(event.dataTransfer.files[0]);
        }}
        className={cn(
          "flex flex-col items-center gap-1 rounded-md border border-dashed border-border px-3 py-6 text-sm text-muted-foreground transition-colors hover:bg-muted",
          dragging && "border-ring bg-muted",
        )}
      >
        <Upload className="size-4" />
        <span>{format(messages.dropZone, { file: label })}</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={acceptForKind(kind)}
        onChange={(event) => {
          pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {error ? (
        <p id={errorId} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface MediaEmptyStateProps {
  editor: Editor;
  kind: MediaKind;
  icon: LucideIcon;
  /** Trigger text, e.g. "Add an image". */
  label: string;
  /** Noun used in copy, e.g. "image". */
  noun: string;
  /** What the drop zone asks for, e.g. "an image". */
  fileLabel: string;
  placeholder: string;
  hint?: ReactNode;
  selected: boolean;
  /** The block's attrs; its upload attrs (`uploadId`, …) decide the placeholder state. */
  uploadAttrs: Record<string, unknown>;
  getPos: () => number | undefined;
  /** Called with a validated URL from the Embed link tab. */
  onEmbed: (url: string) => void;
}

type Tab = "upload" | "link";

/**
 * Empty media block: a trigger that opens Upload / Embed link tabs, or the
 * upload's progress while a file is on its way.
 */
export function MediaEmptyState({
  editor,
  kind,
  icon: Icon,
  label,
  noun,
  fileLabel,
  placeholder,
  hint,
  selected,
  uploadAttrs,
  getPos,
  onEmbed,
}: MediaEmptyStateProps) {
  const status = usePlaceholderStatus(editor, uploadAttrs);
  const task = status.kind === "local" ? status.task : undefined;
  const manager = getUploadManager(editor);
  const canUpload = manager !== null;
  const messages = useMessages(editor).media;
  const unavailable = manager?.unavailableReason ? messages.unavailable : null;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>(canUpload ? "upload" : "link");
  const [draftUrl, setDraftUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable,
  });

  const busy = status.kind === "local" || status.kind === "foreign";
  useEffect(() => {
    if (!busy && selected && editable) setOpen(true);
  }, [busy, selected, editable]);

  if (task) return <MediaUploadStatus editor={editor} task={task} />;
  if (status.kind === "foreign") {
    return (
      <div className={BOX_CLASS} role="status">
        <Loader2 className="size-4 shrink-0 animate-spin" />
        <span className="min-w-0 flex-1 truncate">{messages.foreignUpload}</span>
      </div>
    );
  }

  const applyUrl = () => {
    const result = validateMediaUrl(kind, draftUrl);
    if (!result.ok) {
      setError(messages.url[result.code]);
      return;
    }
    setError(null);
    onEmbed(result.url);
    setOpen(false);
  };

  const upload = (file: File) => {
    const pos = getPos();
    if (pos === undefined) return;
    getUploadManager(editor)?.uploadToNode(pos, file);
    setOpen(false);
  };

  const tabs: { id: Tab; label: string }[] = canUpload
    ? [
        { id: "upload", label: messages.tabs.upload },
        { id: "link", label: messages.tabs.embed },
      ]
    : [{ id: "link", label: messages.tabs.embed }];

  return (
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
        className={cn(BOX_CLASS, "transition-colors hover:bg-muted disabled:pointer-events-none")}
      >
        <Icon className="size-4" />
        {label}
      </PopoverTrigger>
      <PopoverContent
        className="w-80 p-3"
        align="start"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <div className="flex flex-col gap-3">
          <div role="tablist" className="flex gap-1 border-b border-border">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  "-mb-px border-b-2 px-2 pb-1.5 text-sm transition-colors",
                  tab === item.id
                    ? "border-primary font-medium text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          {tab === "upload" && unavailable ? (
            <p className="flex items-start gap-2 text-xs text-destructive" role="alert">
              <AlertCircle className="mt-px size-3.5 shrink-0" />
              {unavailable}
            </p>
          ) : tab === "upload" ? (
            <MediaFileFields
              kind={kind}
              label={fileLabel}
              messages={messages}
              onFile={upload}
              validate={(file) => manager?.validate(file) ?? null}
            />
          ) : (
            <>
              {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
              <MediaUrlFields
                value={draftUrl}
                error={error}
                placeholder={placeholder}
                submitLabel={format(messages.embed, { noun })}
                kind={kind}
                onChange={(value) => {
                  setDraftUrl(value);
                  setError(null);
                }}
                onSubmit={applyUrl}
              />
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
