import { Extension, type Editor } from "@tiptap/core";
import { Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { dropPoint } from "@tiptap/pm/transform";
import type { EditorView } from "@tiptap/pm/view";
import {
  createObjectUrlUpload,
  mediaNodeTypeForFile,
  type UploadFileFn,
  type UploadFileResult,
} from "@/lib/mediaUpload";

export const UPLOAD_NODE_TYPES = ["image", "videoBlock", "audioBlock", "fileBlock"] as const;

/**
 * Transient attr linking a placeholder block to its upload task. Not rendered
 * to HTML; a block whose id has no task in this tab (a collaborator's
 * upload, or a reload mid-upload) shows its normal empty state.
 */
export const uploadIdAttribute = {
  default: null as string | null,
  rendered: false,
  keepOnSplit: false,
};

export interface UploadTask {
  id: string;
  file: File;
  status: "uploading" | "error";
  progress: number;
  error: string | null;
  /** Paste/drop placeholders are removed on failure; Upload-tab uploads show retry. */
  removeOnError: boolean;
}

let nextUploadId = 0;
function createUploadId(): string {
  nextUploadId += 1;
  return `upload-${Date.now().toString(36)}-${nextUploadId}`;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/** Attrs to write onto a block once its file is uploaded. */
export function attrsFromUpload(
  nodeType: string,
  result: UploadFileResult,
  file: File,
): Record<string, unknown> {
  if (nodeType !== "fileBlock") return { src: result.url, uploadId: null };
  return {
    src: result.url,
    name: result.name ?? file.name,
    size: result.size ?? file.size,
    mimeType: result.mimeType ?? (file.type || null),
    uploadId: null,
  };
}

/** Runs uploads for one editor and swaps finished ones into their blocks. */
export class UploadManager {
  private tasks = new Map<string, UploadTask>();
  private controllers = new Map<string, AbortController>();
  private listeners = new Set<() => void>();

  private editor: Editor;
  private uploadFile: UploadFileFn;
  private cleanup?: () => void;

  constructor(editor: Editor, uploadFile: UploadFileFn, cleanup?: () => void) {
    this.editor = editor;
    this.uploadFile = uploadFile;
    this.cleanup = cleanup;
  }

  get(id: string | null | undefined): UploadTask | undefined {
    return id ? this.tasks.get(id) : undefined;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Uploads `file` into the empty block at `pos`. */
  uploadToNode(pos: number, file: File): string | null {
    const node = this.editor.state.doc.nodeAt(pos);
    if (!node) return null;
    const id = createUploadId();
    this.dispatch((tr) => tr.setNodeMarkup(pos, undefined, { ...node.attrs, uploadId: id }));
    this.start(id, file, false);
    return id;
  }

  /** Starts an upload for a block that already carries `uploadId: id`. */
  start(id: string, file: File, removeOnError: boolean) {
    this.controllers.get(id)?.abort();
    const controller = new AbortController();
    this.controllers.set(id, controller);
    this.set({ id, file, status: "uploading", progress: 0, error: null, removeOnError });

    this.uploadFile(file, {
      signal: controller.signal,
      onProgress: (pct) => {
        const task = this.tasks.get(id);
        if (!task || controller.signal.aborted) return;
        this.set({ ...task, progress: Math.max(0, Math.min(100, pct)) });
      },
    }).then(
      (result) => {
        if (controller.signal.aborted) return;
        this.finish(id);
        this.updateNode(id, (node) => attrsFromUpload(node.type.name, result, file));
      },
      (error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return;
        const task = this.tasks.get(id);
        if (!task) return;
        if (task.removeOnError) {
          this.finish(id);
          this.removeNode(id);
          console.error("blockcn media: upload failed", error);
          return;
        }
        this.controllers.delete(id);
        this.set({
          ...task,
          status: "error",
          error: error instanceof Error ? error.message : "Upload failed.",
        });
      },
    );
  }

  retry(id: string) {
    const task = this.tasks.get(id);
    if (task) this.start(id, task.file, task.removeOnError);
  }

  /** Stops the upload. Placeholders are removed; Upload-tab blocks go back to empty. */
  cancel(id: string) {
    const task = this.tasks.get(id);
    this.controllers.get(id)?.abort();
    this.finish(id);
    if (task?.removeOnError) this.removeNode(id);
    else this.updateNode(id, () => ({ uploadId: null }));
  }

  destroy() {
    for (const controller of this.controllers.values()) controller.abort();
    this.controllers.clear();
    this.tasks.clear();
    this.listeners.clear();
    this.cleanup?.();
  }

  private set(task: UploadTask) {
    this.tasks.set(task.id, task);
    this.emit();
  }

  private finish(id: string) {
    this.controllers.delete(id);
    if (this.tasks.delete(id)) this.emit();
  }

  private emit() {
    for (const listener of this.listeners) listener();
  }

  private findNode(id: string): { node: PMNode; pos: number } | null {
    let found: { node: PMNode; pos: number } | null = null;
    this.editor.state.doc.descendants((node, pos) => {
      if (found) return false;
      if (node.attrs.uploadId === id) found = { node, pos };
      return !found;
    });
    return found;
  }

  private updateNode(id: string, attrs: (node: PMNode) => Record<string, unknown>) {
    const found = this.editor.isDestroyed ? null : this.findNode(id);
    if (!found) return;
    this.dispatch((tr) =>
      tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, ...attrs(found.node) }),
    );
  }

  private removeNode(id: string) {
    const found = this.editor.isDestroyed ? null : this.findNode(id);
    if (!found) return;
    this.dispatch((tr) => tr.delete(found.pos, found.pos + found.node.nodeSize));
  }

  /** Upload bookkeeping stays out of undo history; undoing the insert removes the block. */
  private dispatch(build: (tr: Editor["state"]["tr"]) => Editor["state"]["tr"]) {
    if (this.editor.isDestroyed) return;
    const tr = build(this.editor.state.tr).setMeta("addToHistory", false);
    this.editor.view.dispatch(tr);
  }
}

/** The editor's upload manager, or `null` when `MediaUpload` isn't registered. */
export function getUploadManager(editor: Editor): UploadManager | null {
  const storage = (editor.storage as unknown as Record<string, { manager?: UploadManager } | undefined>)
    .mediaUpload;
  return storage?.manager ?? null;
}

function blockTypeFor(view: EditorView, file: File) {
  const { nodes } = view.state.schema;
  return nodes[mediaNodeTypeForFile(file)] ?? nodes.fileBlock ?? null;
}

/**
 * Inserts one placeholder block per file and uploads each. With `pos` the
 * blocks go at the nearest valid drop point; otherwise they replace the
 * selection. Returns false when the schema has no block for any file.
 */
export function insertMediaFiles(
  view: EditorView,
  manager: UploadManager,
  files: File[],
  pos?: number,
): boolean {
  const placeholders = files.flatMap((file) => {
    const type = blockTypeFor(view, file);
    if (!type) return [];
    const id = createUploadId();
    const attrs: Record<string, unknown> = { uploadId: id };
    if (type.name === "fileBlock") attrs.name = file.name;
    return [{ id, file, node: type.create(attrs) }];
  });
  if (!placeholders.length) return false;

  const slice = new Slice(Fragment.from(placeholders.map((p) => p.node)), 0, 0);
  const { tr, doc } = view.state;
  if (pos === undefined) {
    tr.replaceSelection(slice);
  } else {
    const at = dropPoint(doc, pos, slice) ?? pos;
    tr.replace(at, at, slice);
  }
  view.dispatch(tr.scrollIntoView());

  for (const { id, file } of placeholders) manager.start(id, file, true);
  return true;
}

function filesFrom(data: DataTransfer | null): File[] {
  return data ? Array.from(data.files) : [];
}

/** An empty media block under the drop point that this one file can fill. */
function emptyBlockAt(view: EditorView, inside: number, file: File): number | null {
  if (inside < 0) return null;
  const node = view.state.doc.nodeAt(inside);
  if (!node || node.attrs.src || node.attrs.uploadId) return null;
  const type = blockTypeFor(view, file);
  return type && node.type === type ? inside : null;
}

export interface MediaUploadOptions {
  /**
   * Stores a file and resolves with its URL. When omitted, files become
   * object URLs that only last for this tab (demo only).
   */
  uploadFile?: UploadFileFn;
}

interface MediaUploadStorage {
  manager: UploadManager | null;
}

const mediaUploadPluginKey = new PluginKey("mediaUpload");

/** Upload support for media blocks: the task manager plus file paste and drop. */
export const MediaUpload = Extension.create<MediaUploadOptions, MediaUploadStorage>({
  name: "mediaUpload",

  addOptions() {
    return { uploadFile: undefined };
  },

  addStorage() {
    return { manager: null };
  },

  onBeforeCreate() {
    const { uploadFile } = this.options;
    if (uploadFile) {
      this.storage.manager = new UploadManager(this.editor, uploadFile);
    } else {
      const fallback = createObjectUrlUpload();
      this.storage.manager = new UploadManager(this.editor, fallback, fallback.revokeAll);
    }
  },

  onDestroy() {
    this.storage.manager?.destroy();
    this.storage.manager = null;
  },

  addProseMirrorPlugins() {
    const manager = () => this.storage.manager;
    return [
      new Plugin({
        key: mediaUploadPluginKey,
        props: {
          handlePaste(view, event) {
            const files = filesFrom(event.clipboardData);
            const current = manager();
            // Office apps paste text with a picture of it; keep the text.
            if (!files.length || !current || event.clipboardData?.getData("text/plain")) {
              return false;
            }
            return insertMediaFiles(view, current, files);
          },
          handleDrop(view, event, _slice, moved) {
            const files = filesFrom(event.dataTransfer);
            const current = manager();
            if (moved || !files.length || !current || !view.editable) return false;
            const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
            event.preventDefault();
            const target = coords && files.length === 1 ? emptyBlockAt(view, coords.inside, files[0]) : null;
            if (target !== null) {
              current.uploadToNode(target, files[0]);
              return true;
            }
            return insertMediaFiles(view, current, files, coords?.pos ?? view.state.selection.from);
          },
        },
      }),
    ];
  },
});
