import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor, JSONContent } from "@tiptap/core";
import { onDocChange } from "./useEditor";

export type AutosaveStatus = "idle" | "dirty" | "saving" | "saved" | "error";

export interface UseAutosaveOptions {
  /** Wait this long after the last change before saving. Defaults to 1000. */
  debounceMs?: number;
  /** Save pending changes when the component unmounts. Defaults to true. */
  flushOnUnmount?: boolean;
  /** Also save after collaborators' (Yjs) changes. Defaults to false. */
  includeRemote?: boolean;
}

export interface UseAutosaveResult {
  status: AutosaveStatus;
  lastSavedAt: Date | null;
  error: Error | null;
  /** Saves pending changes now; resolves when they (and any follow-up) are saved. */
  flush: () => Promise<void>;
}

/**
 * Saves the document after edits settle. At most one save runs at a time;
 * edits made during a save are saved together right after it. Pending
 * changes are also saved on unmount, on `beforeunload`, and when the page is
 * hidden. A failed save reports `error` and is retried on the next change or
 * `flush()`.
 *
 * @example
 * const { status } = useAutosave(editor, (json) => api.saveDoc(id, json));
 */
export function useAutosave(
  editor: Editor | null,
  save: (json: JSONContent, editor: Editor) => Promise<void> | void,
  { debounceMs = 1000, flushOnUnmount = true, includeRemote = false }: UseAutosaveOptions = {},
): UseAutosaveResult {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  // Mutable state shared by the timer, the event listeners and flush().
  const state = useRef({
    dirty: false,
    timer: null as ReturnType<typeof setTimeout> | null,
    running: null as Promise<void> | null,
    mounted: true,
    /** The document as it was when the editor was destroyed with unsaved changes. */
    final: null as JSONContent | null,
  });

  const runSave = useCallback(async (): Promise<void> => {
    const current = state.current;
    if (current.timer) {
      clearTimeout(current.timer);
      current.timer = null;
    }
    if (current.running) {
      // One at a time: wait for the save in flight; it picks up what changed meanwhile.
      await current.running;
      return;
    }
    if (!editor || !current.dirty) return;
    if (editor.isDestroyed && !current.final) return;

    const run = (async () => {
      while (current.dirty) {
        const json = editor.isDestroyed ? current.final : editor.getJSON();
        if (!json) return;
        current.dirty = false;
        if (current.mounted) setStatus("saving");
        try {
          await saveRef.current(json, editor);
          if (editor.isDestroyed) current.final = null;
          if (current.mounted) {
            setLastSavedAt(new Date());
            setError(null);
            setStatus(current.dirty ? "dirty" : "saved");
          }
        } catch (err) {
          current.dirty = true;
          if (current.mounted) {
            setError(err instanceof Error ? err : new Error(String(err)));
            setStatus("error");
          }
          return;
        }
      }
    })();
    current.running = run;
    try {
      await run;
    } finally {
      current.running = null;
    }
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    const current = state.current;
    current.mounted = true;
    const unsubscribe = onDocChange(editor, includeRemote, () => {
      current.dirty = true;
      // While saving, the loop in runSave picks this up; keep showing "saving".
      if (!current.running) setStatus("dirty");
      if (current.timer) clearTimeout(current.timer);
      current.timer = setTimeout(() => void runSave(), debounceMs);
    });
    // `destroy` is emitted before the editor is torn down, so getJSON() still works.
    const onDestroy = () => {
      if (current.dirty) current.final = editor.getJSON();
    };
    editor.on("destroy", onDestroy);
    const onBeforeUnload = () => void runSave();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void runSave();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      unsubscribe();
      editor.off("destroy", onDestroy);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibility);
      current.mounted = false;
      if (flushOnUnmount) void runSave();
      else if (current.timer) clearTimeout(current.timer);
    };
  }, [editor, includeRemote, debounceMs, flushOnUnmount, runSave]);

  const flush = useCallback(() => runSave(), [runSave]);
  return { status, lastSavedAt, error, flush };
}
