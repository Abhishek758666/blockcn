import { useEffect, useRef, type DependencyList } from "react";
import {
  useEditor as useTiptapEditor,
  type UseEditorOptions as TiptapUseEditorOptions,
} from "@tiptap/react";
import type { Editor, JSONContent } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";
import { editorExtensions } from "../../editor-core/schema/extensions";
import { DEFAULT_EDITOR_CONTENT } from "../../editor-core/schema/demoContent";
import { NOT_AN_EDIT_META } from "../../editor-core/changeMeta";

export { DEFAULT_EDITOR_CONTENT };

/**
 * Root class on the editor element. `editor.css` styles this class.
 * Replace it with `editorProps.attributes.class`; other attributes are kept.
 */
export const EDITOR_CLASS_NAME = "blockcn-editor";

export interface ChangeOptions {
  /**
   * Called with the document after it changes, debounced by
   * `onChangeDebounceMs`. Selection-only transactions never call it, and
   * collaborators' changes (Yjs updates) only do with `includeRemote`.
   * A pending call is made when the editor unmounts.
   */
  onChange?: (json: JSONContent, editor: Editor) => void;
  /** Defaults to 300. */
  onChangeDebounceMs?: number;
  /** Also call `onChange` for changes that arrived from collaborators. Defaults to false. */
  includeRemote?: boolean;
}

export type UseEditorOptions = TiptapUseEditorOptions & ChangeOptions;

// y-tiptap's transaction meta key (see EditorLock).
const REMOTE_SYNC_META = "y-sync$";

/**
 * Whether a y-tiptap transaction came from a collaborator. Its sync plugin
 * marks every change it applies from Yjs, including this client's own Yjs
 * undo/redo; those carry `isUndoRedoOperation` (the Yjs transaction's origin
 * is a `Y.UndoManager`, which only ever replays this client's changes), so
 * they count as local.
 */
function isRemoteSync(tr: Transaction): boolean {
  const meta = tr.getMeta(REMOTE_SYNC_META) as { isChangeOrigin?: boolean; isUndoRedoOperation?: boolean } | undefined;
  return Boolean(meta) && !meta?.isUndoRedoOperation;
}

/**
 * Whether a dispatched transaction (with whatever plugins appended to it)
 * changed the document locally. Collaborators' changes don't count unless
 * `includeRemote`; local Yjs undo/redo does. Steps marked `NOT_AN_EDIT_META`
 * (e.g. re-highlighting) never count.
 */
export function isLocalDocChange(
  transaction: Transaction,
  appended: readonly Transaction[] = [],
  includeRemote = false,
): boolean {
  return [transaction, ...appended].some(
    (tr) => tr.docChanged && !tr.getMeta(NOT_AN_EDIT_META) && (includeRemote || !isRemoteSync(tr)),
  );
}

/** Subscribes to the editor's document changes; returns an unsubscribe function. */
export function onDocChange(editor: Editor, includeRemote: boolean, listener: () => void): () => void {
  const handler = ({
    transaction,
    appendedTransactions,
  }: {
    transaction: Transaction;
    appendedTransactions?: Transaction[];
  }) => {
    if (isLocalDocChange(transaction, appendedTransactions, includeRemote)) listener();
  };
  editor.on("transaction", handler);
  return () => {
    editor.off("transaction", handler);
  };
}

const EMPTY_DEPS: DependencyList = [];

/**
 * Deep-merge two option objects. Top-level fields and `editorProps` keys
 * from `override` win. `editorProps.attributes` are merged key by key, with
 * `EDITOR_CLASS_NAME` as the default class when neither side sets one.
 */
export function mergeEditorOptions(
  base: UseEditorOptions,
  override: UseEditorOptions = {},
): UseEditorOptions {
  return {
    ...base,
    ...override,
    editorProps: {
      ...base.editorProps,
      ...override.editorProps,
      attributes: {
        class: EDITOR_CLASS_NAME,
        ...base.editorProps?.attributes,
        ...override.editorProps?.attributes,
      },
    },
  };
}

const DEFAULT_OPTIONS: UseEditorOptions = {
  extensions: editorExtensions,
  content: "",
  editable: true,
  editorProps: {
    attributes: {
      class: EDITOR_CLASS_NAME,
    },
  },
};

/** defaults < preset < per-call options, each step merged with mergeEditorOptions. */
function resolveEditorOptions(preset: UseEditorOptions, options: UseEditorOptions) {
  return mergeEditorOptions(mergeEditorOptions(DEFAULT_OPTIONS, preset), options);
}

function useResolvedEditor(
  preset: UseEditorOptions,
  options: UseEditorOptions,
  deps: DependencyList | undefined,
): Editor | null {
  const { onChange, onChangeDebounceMs = 300, includeRemote = false, ...merged } = resolveEditorOptions(
    preset,
    options,
  );
  const editable = merged.editable ?? true;
  const omittedDeps = deps === undefined;
  const extensions = merged.extensions;
  const seenExtensions = useRef<typeof extensions | null>(null);
  const editor = useTiptapEditor(merged, deps ?? EMPTY_DEPS);

  useEffect(() => {
    const previous = seenExtensions.current;
    seenExtensions.current = extensions;
    if (process.env.NODE_ENV === "production" || !omittedDeps || previous === null) return;
    if (previous !== extensions) {
      console.warn(
        "useEditor: extensions changed between renders without deps. The editor is created once; pass deps to recreate it when extensions change.",
      );
    }
  }, [extensions, omittedDeps]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
  }, [editor, editable]);

  // Latest callback without resubscribing; inline functions are fine.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  const hasOnChange = Boolean(onChange);

  useEffect(() => {
    if (!editor || !hasOnChange) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    // The document as it was when the editor was destroyed, if a call was still pending.
    let final: JSONContent | null = null;
    const emit = () => {
      timer = null;
      const json = editor.isDestroyed ? final : editor.getJSON();
      if (json) onChangeRef.current?.(json, editor);
    };
    const unsubscribe = onDocChange(editor, includeRemote, () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(emit, onChangeDebounceMs);
    });
    // `destroy` is emitted before the editor is torn down, so getJSON() still works.
    const onDestroy = () => {
      if (timer) final = editor.getJSON();
    };
    editor.on("destroy", onDestroy);
    return () => {
      unsubscribe();
      editor.off("destroy", onDestroy);
      if (timer) {
        clearTimeout(timer);
        emit();
      }
    };
  }, [editor, hasOnChange, includeRemote, onChangeDebounceMs]);

  return editor;
}

/**
 * Create a Tiptap editor with the blockcn defaults: the core schema, an empty
 * document, and the `blockcn-editor` root class.
 *
 * The editor is created once. Pass `deps` to destroy and recreate it when
 * those values change. In development, changing the extensions array without
 * `deps` logs a warning and leaves the first editor in place.
 */
export function useEditor(
  options: UseEditorOptions = {},
  deps?: DependencyList,
): Editor | null {
  return useResolvedEditor({}, options, deps);
}

/**
 * Bind a preset, then use the returned hook in any component.
 * Preset options sit under the options passed to each call. `editorProps`
 * and `editorProps.attributes` are deep-merged, so a call can override one
 * attribute without dropping the rest of the preset.
 *
 * @example
 * const useReadonlyEditor = createUseEditor({ editable: false });
 */
export function createUseEditor(preset: UseEditorOptions = {}) {
  return function useConfiguredEditor(
    options: UseEditorOptions = {},
    deps?: DependencyList,
  ) {
    return useResolvedEditor(preset, options, deps);
  };
}
