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
 * hidden. A failed save reports `error` and is retried on the next change,
 * `flush()`, or the debounce timer. Each editor keeps its own save state, so
 * swapping the editor flushes the previous one and starts the next one clean.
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
  const debounceRef = useRef(debounceMs);
  debounceRef.current = debounceMs;

  // One slot per editor. A swap must not let the old editor's in-flight save
  // clear the new editor's dirty flag or swallow its timer.
  const slots = useRef(
    new WeakMap<
      Editor,
      {
        dirty: boolean;
        timer: ReturnType<typeof setTimeout> | null;
        running: Promise<void> | null;
        mounted: boolean;
        /** The document as it was when this editor was destroyed with unsaved changes. */
        final: JSONContent | null;
      }
    >(),
  );

  const slotFor = useCallback((instance: Editor) => {
    let current = slots.current.get(instance);
    if (!current) {
      current = { dirty: false, timer: null, running: null, mounted: false, final: null };
      slots.current.set(instance, current);
    }
    return current;
  }, []);

  const runSave = useCallback(
    async function saveEditor(instance: Editor): Promise<void> {
      const current = slotFor(instance);
      if (current.timer) {
        clearTimeout(current.timer);
        current.timer = null;
      }
      if (current.running) {
        await current.running;
        // That save only finishes this editor. A change that landed during it still needs a save.
        if (current.dirty) return saveEditor(instance);
        return;
      }
      if (!current.dirty) return;
      if (instance.isDestroyed && !current.final) return;

      const run = (async () => {
        while (current.dirty) {
          const json = instance.isDestroyed ? current.final : instance.getJSON();
          if (!json) return;
          current.dirty = false;
          if (current.mounted) setStatus("saving");
          try {
            await saveRef.current(json, instance);
            if (instance.isDestroyed && !current.dirty) current.final = null;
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
        if (current.dirty && current.mounted) {
          current.timer = setTimeout(() => void saveEditor(instance), debounceRef.current);
        }
      }
    },
    [slotFor],
  );

  useEffect(() => {
    if (!editor) return;
    const current = slotFor(editor);
    current.mounted = true;
    if (!current.dirty && !current.running) {
      setStatus("idle");
      setError(null);
    }
    const unsubscribe = onDocChange(editor, includeRemote, () => {
      current.dirty = true;
      // While saving, the loop in runSave picks this up; keep showing "saving".
      if (!current.running) setStatus("dirty");
      if (current.timer) clearTimeout(current.timer);
      current.timer = setTimeout(() => void runSave(editor), debounceMs);
    });
    // `destroy` is emitted before the editor is torn down, so getJSON() still works.
    const onDestroy = () => {
      if (current.dirty) current.final = editor.getJSON();
    };
    editor.on("destroy", onDestroy);
    const onBeforeUnload = () => void runSave(editor);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void runSave(editor);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      unsubscribe();
      editor.off("destroy", onDestroy);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibility);
      current.mounted = false;
      // The editor often outlives this hook. Capture now: destroy has not run, and this cleanup
      // removes the destroy listener that would have captured it.
      if (flushOnUnmount && current.dirty && !editor.isDestroyed) current.final = editor.getJSON();
      if (flushOnUnmount) void runSave(editor);
      else if (current.timer) {
        clearTimeout(current.timer);
        current.timer = null;
      }
    };
  }, [editor, includeRemote, debounceMs, flushOnUnmount, runSave, slotFor]);

  const flush = useCallback(() => (editor ? runSave(editor) : Promise.resolve()), [editor, runSave]);
  return { status, lastSavedAt, error, flush };
}
