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

/**
 * Transient attrs on a placeholder block whose file is uploading. They live in
 * the document (and so sync to collaborators, because y-tiptap rebuilds the
 * doc on every remote change and a position-only tracker would lose the
 * block), but nothing else about the upload does: the File, progress and
 * errors stay in this tab's `UploadManager`. Not rendered to HTML.
 *
 * - `uploadId` links the block to a task in the uploader's tab.
 * - `uploaderClientId` is the uploader's Yjs clientID (null without
 *   collaboration), so other clients can tell whether that user is still here.
 * - `uploadStartedAt` lets a placeholder expire if the uploader vanished
 *   without their awareness state being cleaned up.
 *
 * See `UploadManager.placeholderStatus` for how a block with these is shown.
 */
export const uploadIdAttribute = {
  default: null as string | null,
  rendered: false,
  keepOnSplit: false,
};

const transientNumberAttribute = {
  default: null as number | null,
  rendered: false,
  keepOnSplit: false,
};

/** Spread into a media node's attributes. */
export const uploadAttributes = {
  uploadId: uploadIdAttribute,
  uploaderClientId: transientNumberAttribute,
  uploadStartedAt: transientNumberAttribute,
};

/** Attrs that clear a block's placeholder state. */
const CLEARED_UPLOAD_ATTRS = { uploadId: null, uploaderClientId: null, uploadStartedAt: null };

/** A foreign placeholder older than this is treated as abandoned, even if its uploader is still around. */
export const UPLOAD_STALE_MS = 10 * 60 * 1000;

/** Shown instead of uploading when a shared document has no `uploadFile`. */
export const COLLABORATIVE_UPLOAD_UNAVAILABLE = "Uploads need an upload endpoint in shared documents.";

/**
 * How a block with upload attrs should look in this tab:
 * - `none`: not a placeholder
 * - `local`: this tab is uploading (or failed to upload) its file
 * - `foreign`: another user is uploading it; show that, with no actions
 * - `stale`: nobody is uploading it any more (reload, closed tab, timeout, or
 *   undo/redo brought back a placeholder whose task is gone); show the normal
 *   empty block, which can be filled again
 */
export type PlaceholderStatus =
  | { kind: "none" }
  | { kind: "local"; task: UploadTask }
  | { kind: "foreign" }
  | { kind: "stale" };

export interface UploadTask {
  id: string;
  file: File;
  status: "uploading" | "error";
  progress: number;
  error: string | null;
  /** Paste/drop placeholders are removed when cancelled; Upload-tab blocks go back to empty. */
  removeOnError: boolean;
}

/** A problem with files that never became blocks (one per paste or drop, listing every file). */
export interface UploadNotice {
  id: string;
  message: string;
  fileNames: string[];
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
  if (nodeType !== "fileBlock") return { src: result.url, ...CLEARED_UPLOAD_ATTRS };
  return {
    src: result.url,
    name: result.name ?? file.name,
    size: result.size ?? file.size,
    mimeType: result.mimeType ?? (file.type || null),
    ...CLEARED_UPLOAD_ATTRS,
  };
}

interface CollaborationLike {
  name: string;
  options: { document?: { clientID?: number }; provider?: { awareness?: AwarenessLike | null } };
}

interface AwarenessLike {
  getStates(): Map<number, unknown>;
  on(event: "change", listener: () => void): void;
  off(event: "change", listener: () => void): void;
}

function findExtension(editor: Editor, name: string): CollaborationLike | undefined {
  return editor.extensionManager.extensions.find((extension) => extension.name === name) as
    | CollaborationLike
    | undefined;
}

/** True when the Collaboration (Yjs) extension is registered. */
export function isCollaborativeEditor(editor: Editor): boolean {
  return Boolean(findExtension(editor, "collaboration"));
}

export interface UploadManagerOptions {
  /** Called with `revokeAll` on destroy, e.g. for object URLs. */
  cleanup?: () => void;
  /** Uploads are refused with this message (e.g. a shared doc without `uploadFile`). */
  unavailableReason?: string | null;
  /** Whether a collaborator with this Yjs clientID is still connected. Defaults to the CollaborationCaret awareness. */
  isUploaderActive?: (clientId: number) => boolean;
}

/** Runs uploads for one editor and swaps finished ones into their blocks. */
export class UploadManager {
  private tasks = new Map<string, UploadTask>();
  private controllers = new Map<string, AbortController>();
  private listeners = new Set<() => void>();
  private notices: UploadNotice[] = [];

  private editor: Editor;
  private uploadFile: UploadFileFn;
  private cleanup?: () => void;
  private isUploaderActiveOption?: (clientId: number) => boolean;
  private awareness: AwarenessLike | null = null;
  private onAwarenessChange = () => this.emit();
  /** Why uploads can't run here, or null when they can. */
  readonly unavailableReason: string | null;

  constructor(editor: Editor, uploadFile: UploadFileFn, options: UploadManagerOptions = {}) {
    this.editor = editor;
    this.uploadFile = uploadFile;
    this.cleanup = options.cleanup;
    this.unavailableReason = options.unavailableReason ?? null;
    this.isUploaderActiveOption = options.isUploaderActive;
  }

  /** Re-render foreign placeholders when collaborators come and go. Call once the editor exists. */
  connectAwareness() {
    if (this.awareness) return;
    this.awareness = findExtension(this.editor, "collaborationCaret")?.options.provider?.awareness ?? null;
    this.awareness?.on("change", this.onAwarenessChange);
  }

  get(id: string | null | undefined): UploadTask | undefined {
    return id ? this.tasks.get(id) : undefined;
  }

  /** Notices for files that were refused before uploading. Same array until it changes. */
  getNotices = (): UploadNotice[] => this.notices;

  /** Adds one notice for a group of refused files. */
  notify(message: string, files: File[]) {
    this.notices = [...this.notices, { id: createUploadId(), message, fileNames: files.map((file) => file.name) }];
    this.emit();
  }

  dismissNotice(id: string) {
    this.notices = this.notices.filter((notice) => notice.id !== id);
    this.emit();
  }

  /** This tab's Yjs clientID, or null without collaboration. */
  clientId(): number | null {
    return findExtension(this.editor, "collaboration")?.options.document?.clientID ?? null;
  }

  private isUploaderActive(clientId: number): boolean {
    if (this.isUploaderActiveOption) return this.isUploaderActiveOption(clientId);
    // Without awareness there's no way to know; rely on the timeout.
    return this.awareness ? this.awareness.getStates().has(clientId) : true;
  }

  /** See `PlaceholderStatus`. */
  placeholderStatus(attrs: Record<string, unknown>, now = Date.now()): PlaceholderStatus {
    const id = attrs.uploadId;
    if (typeof id !== "string" || !id) return { kind: "none" };
    const task = this.tasks.get(id);
    if (task) return { kind: "local", task };
    const uploader = attrs.uploaderClientId;
    const startedAt = attrs.uploadStartedAt;
    if (
      typeof uploader === "number" &&
      uploader !== this.clientId() &&
      typeof startedAt === "number" &&
      now - startedAt < UPLOAD_STALE_MS &&
      this.isUploaderActive(uploader)
    ) {
      return { kind: "foreign" };
    }
    return { kind: "stale" };
  }

  /** True when a block can take a new file: no src, and no live upload of its own. */
  isFillable(node: PMNode): boolean {
    if (node.attrs.src) return false;
    const status = this.placeholderStatus(node.attrs).kind;
    return status === "none" || status === "stale";
  }

  /** Attrs that mark a block as this tab's placeholder for upload `id`. */
  placeholderAttrs(id: string): Record<string, unknown> {
    return { uploadId: id, uploaderClientId: this.clientId(), uploadStartedAt: Date.now() };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /**
   * Uploads `file` into the empty block at `pos`. Refuses a block with a src
   * or with someone's live upload, so a collaborator's placeholder is never
   * taken over.
   */
  uploadToNode(pos: number, file: File): string | null {
    if (this.unavailableReason) return null;
    const node = this.editor.state.doc.nodeAt(pos);
    if (!node || !this.isFillable(node)) return null;
    const id = createUploadId();
    this.dispatch((tr) => tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...this.placeholderAttrs(id) }));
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
    else this.updateNode(id, () => ({ ...CLEARED_UPLOAD_ATTRS }));
  }

  destroy() {
    for (const controller of this.controllers.values()) controller.abort();
    this.controllers.clear();
    this.tasks.clear();
    this.listeners.clear();
    this.awareness?.off("change", this.onAwarenessChange);
    this.awareness = null;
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
  if (manager.unavailableReason) return false;
  const placeholders = files.flatMap((file) => {
    const type = blockTypeFor(view, file);
    if (!type) return [];
    const id = createUploadId();
    const attrs: Record<string, unknown> = manager.placeholderAttrs(id);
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

/** An empty (or abandoned placeholder) media block under the drop point that this one file can fill. */
function emptyBlockAt(view: EditorView, manager: UploadManager, inside: number, file: File): number | null {
  if (inside < 0) return null;
  const node = view.state.doc.nodeAt(inside);
  if (!node || !manager.isFillable(node)) return null;
  const type = blockTypeFor(view, file);
  return type && node.type === type ? inside : null;
}

export interface MediaUploadOptions {
  /**
   * Stores a file and resolves with its URL. When omitted, files become
   * object URLs that only last for this tab (demo only).
   */
  uploadFile?: UploadFileFn;
  /**
   * Whether the document is shared. Detected from the Collaboration extension
   * when omitted. A shared document without `uploadFile` refuses uploads
   * (object URLs would only work in the uploader's tab); embedding by URL
   * still works.
   */
  collaborative?: boolean;
  /** Whether the collaborator with this Yjs clientID is still connected. Defaults to CollaborationCaret's awareness. */
  isUploaderActive?: (clientId: number) => boolean;
}

interface MediaUploadStorage {
  manager: UploadManager | null;
}

const mediaUploadPluginKey = new PluginKey("mediaUpload");

/** Upload support for media blocks: the task manager plus file paste and drop. */
export const MediaUpload = Extension.create<MediaUploadOptions, MediaUploadStorage>({
  name: "mediaUpload",

  addOptions() {
    return { uploadFile: undefined, collaborative: undefined, isUploaderActive: undefined };
  },

  addStorage() {
    return { manager: null };
  },

  onBeforeCreate() {
    const { uploadFile, isUploaderActive } = this.options;
    const collaborative = this.options.collaborative ?? isCollaborativeEditor(this.editor);
    if (uploadFile) {
      this.storage.manager = new UploadManager(this.editor, uploadFile, { isUploaderActive });
    } else if (collaborative) {
      const refuse: UploadFileFn = () => Promise.reject(new Error(COLLABORATIVE_UPLOAD_UNAVAILABLE));
      this.storage.manager = new UploadManager(this.editor, refuse, {
        unavailableReason: COLLABORATIVE_UPLOAD_UNAVAILABLE,
        isUploaderActive,
      });
    } else {
      const fallback = createObjectUrlUpload();
      this.storage.manager = new UploadManager(this.editor, fallback, {
        cleanup: fallback.revokeAll,
        isUploaderActive,
      });
    }
  },

  onCreate() {
    this.storage.manager?.connectAwareness();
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
            if (current.unavailableReason) {
              current.notify(current.unavailableReason, files);
              return true;
            }
            return insertMediaFiles(view, current, files);
          },
          handleDrop(view, event, _slice, moved) {
            const files = filesFrom(event.dataTransfer);
            const current = manager();
            if (moved || !files.length || !current || !view.editable) return false;
            const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
            event.preventDefault();
            if (current.unavailableReason) {
              current.notify(current.unavailableReason, files);
              return true;
            }
            const target =
              coords && files.length === 1 ? emptyBlockAt(view, current, coords.inside, files[0]) : null;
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
