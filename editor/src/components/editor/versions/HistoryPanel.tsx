"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import type { Editor, JSONContent } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { History } from "../icons";
import { useEditorContext } from "../../../components/editor/editorContext";
import { useMessages } from "../../../components/editor/messagesContext";
import { format } from "../../../editor-core/i18n/messages";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";
import { diffDocuments, documentText } from "./versionDiff";
import { versionsOf } from "./versionExtension";
import type { DiffPart, VersionMeta } from "./versionTypes";
import { cn } from "@/lib/utils";
import "./versions.css";
import { Button, EditorPopover, Menu, MenuRadioGroup, MenuRadioItem } from "../kit";

const EMPTY: VersionMeta[] = [];
const DIFF_DEBOUNCE_MS = 150;

function formatWhen(ms: number): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(ms);
}

function authorNames(version: VersionMeta): string {
  return version.authors.map((author) => author.name).filter(Boolean).join(", ");
}

/**
 * Lists saved versions, previews one, diffs it with another or with the
 * current document, and restores it in one undo step. Renders nothing when
 * the versions add-on is not installed. Place it outside `Editor.Chrome` so
 * read-only viewers can still open it.
 */
export function HistoryPanel({
  editor: editorProp,
  className,
  iconOnly = false,
}: {
  editor?: Editor;
  className?: string;
  /** Icon button with a tooltip, instead of the labeled trigger. */
  iconOnly?: boolean;
}) {
  const editor = useEditorContext(editorProp);
  const versions = versionsOf(editor);
  const messages = useMessages(editor).versions;
  const headingId = useId();
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const cacheRef = useRef(new Map<string, JSONContent | null>());
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [compare, setCompare] = useState<string>("current");
  const [preview, setPreview] = useState<JSONContent | null>(null);
  const [parts, setParts] = useState<DiffPart[] | null>(null);
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const metas = useSyncExternalStore(
    (listener) => versions?.subscribe(listener) ?? (() => {}),
    () => versions?.getMetas() ?? EMPTY,
    () => EMPTY,
  );
  const error = useSyncExternalStore(
    (listener) => versions?.subscribe(listener) ?? (() => {}),
    () => versions?.getError() ?? null,
    () => null,
  );
  const canWrite = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable && !isEditorLocked(current.state),
  });
  // The open panel compares against the live document. Closed, it does not follow edits:
  // that would re-render it (and deep-compare the document) on every keystroke.
  const doc = useEditorState({
    editor,
    selector: ({ editor: current }) => (open ? current.state.doc : null),
    // Documents are immutable: a new one is a change.
    equalityFn: Object.is,
  });

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open || !versions || !selected) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- nothing selected, nothing to preview
      setPreview(null);
      return;
    }
    let cancelled = false;
    const readVersion = async (id: string) => {
      if (cacheRef.current.has(id)) return cacheRef.current.get(id) ?? null;
      const json = await versions.read(id);
      cacheRef.current.set(id, json);
      return json;
    };
    void readVersion(selected).then((json) => {
      if (!cancelled) setPreview(json);
    }).catch(() => {
      if (!cancelled) setPreview(null);
    });
    return () => {
      cancelled = true;
    };
  }, [open, versions, selected, metas]);

  useEffect(() => {
    if (!open || !versions || !selected || !preview) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no preview, no diff
      setParts(null);
      return;
    }
    let cancelled = false;
    let timer = 0;
    const readVersion = async (id: string) => {
      if (cacheRef.current.has(id)) return cacheRef.current.get(id) ?? null;
      const json = await versions.read(id);
      cacheRef.current.set(id, json);
      return json;
    };
    const compute = async () => {
      try {
        const to = compare === "current" ? (doc?.toJSON() as JSONContent | null) : await readVersion(compare);
        if (cancelled || !to) {
          if (!cancelled) setParts(null);
          return;
        }
        if (!cancelled) setParts(diffDocuments(preview, to));
      } catch {
        if (!cancelled) setParts(null);
      }
    };
    if (compare === "current") timer = window.setTimeout(() => void compute(), DIFF_DEBOUNCE_MS);
    else void compute();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, versions, selected, compare, preview, metas, doc]);

  if (!versions) return null;

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  async function restore() {
    if (!versions || !selected) return;
    if (await versions.restore(selected)) setNotice(messages.restored);
  }

  async function rename(event: FormEvent) {
    event.preventDefault();
    if (!versions || !selected) return;
    if (await versions.rename(selected, name)) setNotice(messages.named);
  }

  async function remove() {
    if (!versions || !selected) return;
    if (await versions.remove(selected)) {
      setSelected(null);
      setNotice(messages.deleted);
    }
  }

  const changed = parts?.some((part) => part.type !== "equal") ?? false;
  const compareLabel =
    compare === "current"
      ? messages.current
      : (metas.find((version) => version.id === compare)?.name ?? messages.current);

  return (
    <div data-blockcn-history="" className={cn("relative", className)}>
      <EditorPopover
        open={open}
        onOpenChange={setOpen}
        tooltip={iconOnly ? messages.open : undefined}
        side="bottom"
        align="start"
        className="max-h-96 w-80 overflow-y-auto p-3"
        aria-label={messages.title}
        trigger={
          iconOnly ? (
            <Button ref={buttonRef} type="button" variant="outline" size="icon" aria-controls={panelId} aria-label={messages.open}>
              <History aria-hidden />
            </Button>
          ) : (
            <button
              ref={buttonRef}
              type="button"
              aria-controls={panelId}
              className="rounded-md border border-border bg-background px-2 py-1 text-xs focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {messages.open}
            </button>
          )
        }
      >
        <div
          ref={panelRef}
          id={panelId}
          role="region"
          aria-labelledby={headingId}
          tabIndex={-1}
          className="flex flex-col gap-2 text-start text-sm outline-none"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              close();
            }
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id={headingId} className="text-sm font-semibold">
              {messages.title}
            </h2>
            <button
              type="button"
              className="rounded-md px-2 py-0.5 text-xs text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              onClick={close}
            >
              {messages.close}
            </button>
          </div>
          <p className="sr-only" aria-live="polite">
            {notice}
          </p>
          {error ? <p className="text-xs text-destructive">{messages.failed}</p> : null}
          {!canWrite ? <p className="text-xs text-muted-foreground">{messages.readOnly}</p> : null}
          {metas.length === 0 ? (
            <p className="text-xs text-muted-foreground">{messages.empty}</p>
          ) : (
            <ul aria-label={messages.list} className="flex flex-col gap-1">
              {metas.map((version) => {
                const authors = authorNames(version);
                const label = format(messages.versionLabel, {
                  name: version.name ?? messages.unnamed,
                  time: formatWhen(version.createdAt),
                  authors: authors || messages.unknownAuthor,
                });
                return (
                  <li key={version.id}>
                    <button
                      type="button"
                      aria-pressed={selected === version.id}
                      aria-label={label}
                      className={cn(
                        "flex w-full flex-col rounded-md border border-border px-2 py-1 text-start focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                        selected === version.id && "border-ring",
                      )}
                      onClick={() => {
                        setSelected(version.id);
                        setName(version.name ?? "");
                        setCompare("current");
                      }}
                    >
                      <span translate="no" className="text-xs font-medium">
                        {version.name ?? messages.unnamed}
                      </span>
                      <span translate="no" className="text-xs text-muted-foreground">
                        {formatWhen(version.createdAt)}
                        {authors ? ` · ${authors}` : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {selected ? (
            <>
              <div className="flex flex-col gap-1 text-xs">
                <span id={`${panelId}-compare`}>{messages.compare}</span>
                <Menu
                  modal={false}
                  align="start"
                  aria-label={messages.compare}
                  className="max-h-64 w-72"
                  trigger={
                    <button
                      type="button"
                      aria-labelledby={`${panelId}-compare`}
                      className="rounded-md border border-border bg-background px-2 py-1 text-start text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      {compareLabel}
                    </button>
                  }
                >
                  <MenuRadioGroup value={compare} onValueChange={setCompare}>
                    <MenuRadioItem value="current">{messages.current}</MenuRadioItem>
                    {metas
                      .filter((version) => version.id !== selected)
                      .map((version) => (
                        <MenuRadioItem key={version.id} value={version.id}>
                          {version.name ?? formatWhen(version.createdAt)}
                        </MenuRadioItem>
                      ))}
                  </MenuRadioGroup>
                </Menu>
              </div>
              <div role="region" aria-label={messages.previewRegion} className="rounded-md border border-border p-2 text-xs whitespace-pre-wrap">
                {preview ? documentText(preview) : messages.empty}
              </div>
              <div aria-label={messages.diff} className="rounded-md border border-border p-2 text-xs whitespace-pre-wrap">
                {!parts || !changed ? (
                  <span className="text-muted-foreground">{messages.noChanges}</span>
                ) : (
                  parts.map((part, index) =>
                    part.type === "equal" ? (
                      <span key={index}>{part.text}</span>
                    ) : part.type === "insert" ? (
                      <ins key={index} className="blockcn-version-insert">
                        <span className="sr-only">{messages.inserted}</span>
                        {part.text}
                      </ins>
                    ) : (
                      <del key={index} className="blockcn-version-delete">
                        <span className="sr-only">{messages.removed}</span>
                        {part.text}
                      </del>
                    ),
                  )
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  disabled={!canWrite}
                  className="rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground disabled:opacity-50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  onClick={() => void restore()}
                >
                  {messages.restore}
                </button>
                <button
                  type="button"
                  disabled={!canWrite}
                  className="rounded-md border border-border px-2 py-1 text-xs disabled:opacity-50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  onClick={() => void remove()}
                >
                  {messages.delete}
                </button>
              </div>
              <form className="flex flex-col gap-1" onSubmit={(event) => void rename(event)}>
                <label className="flex flex-col gap-1 text-xs">
                  {messages.nameLabel}
                  <input
                    value={name}
                    disabled={!canWrite}
                    onChange={(event) => setName(event.target.value)}
                    className="rounded-md border border-border bg-background px-2 py-1 text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={!canWrite}
                  className="self-start rounded-md border border-border px-2 py-1 text-xs disabled:opacity-50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {messages.nameAction}
                </button>
              </form>
            </>
          ) : null}
        </div>
      </EditorPopover>
    </div>
  );
}
