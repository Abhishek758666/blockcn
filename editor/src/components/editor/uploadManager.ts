import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import {
  DEFAULT_UPLOAD_ACCEPT,
  DEFAULT_UPLOAD_MAX_SIZE,
  isServerUploader,
  formatFileSize,
  uploadRejectionReason,
  type ObjectUrlUpload,
  type UploadFileFn,
  type UploadFileResult,
} from "../../lib/mediaUpload";
import { getMessages } from "../../editor-core/i18n/I18n";
import { allowWhileLocked } from "../../editor-core/lock/EditorLock";
import { format } from "../../editor-core/i18n/messages";
import {
  CLEARED_UPLOAD_ATTRS,
  UPLOAD_HEARTBEAT_MS,
  resolvePlaceholderStatus,
  type PlaceholderStatus,
  type UploadNotice,
  type UploadTask,
} from "./placeholderStatus";

let nextUploadId = 0;
export function createUploadId(): string {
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

/** Called for every file that fails: refused before upload (type, size) or rejected by `uploadFile`. */
export type UploadErrorHandler = (error: Error, file: File) => void;

export interface UploadManagerOptions {
  /** Called with `revokeAll` on destroy, e.g. for object URLs. */
  cleanup?: () => void;
  /** The object-URL fallback, whose URLs are released when no block uses them. */
  objectUrls?: ObjectUrlUpload;
  /** Allowed MIME types / `type/*` / `.ext`; null allows any. */
  accept?: readonly string[] | null;
  /** Largest file in bytes; null for no limit. */
  maxSize?: number | null;
  onUploadError?: UploadErrorHandler;
  /** Uploads are refused with this message (e.g. a shared doc without `uploadFile`). */
  unavailableReason?: string | null;
  /** Whether a collaborator with this Yjs clientID is still connected. Defaults to the CollaborationCaret awareness. */
  isUploaderActive?: (clientId: number) => boolean;
}

/** Runs uploads for one editor and swaps finished ones into their blocks. */
export class UploadManager {
  private tasks = new Map<string, UploadTask>();
  /** Document position of each live placeholder, mapped through later transactions. */
  private positions = new Map<string, number>();
  /** When each upload's `uploadStartedAt` was last written. */
  private heartbeats = new Map<string, number>();
  private controllers = new Map<string, AbortController>();
  private listeners = new Set<() => void>();
  private notices: UploadNotice[] = [];

  private editor: Editor;
  private uploadFile: UploadFileFn;
  private cleanup?: () => void;
  private isUploaderActiveOption?: (clientId: number) => boolean;
  private onUploadError?: UploadErrorHandler;
  private accept: readonly string[] | null;
  private maxSize: number | null;
  /** The object-URL fallback, when no `uploadFile` is configured. */
  readonly objectUrls: ObjectUrlUpload | null;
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
    this.onUploadError = options.onUploadError;
    // The example server's limits only make sense for its own client; other uploaders set their own.
    const server = isServerUploader(uploadFile);
    this.accept = options.accept === undefined ? (server ? DEFAULT_UPLOAD_ACCEPT : null) : options.accept;
    this.maxSize = options.maxSize === undefined ? (server ? DEFAULT_UPLOAD_MAX_SIZE : null) : options.maxSize;
    this.objectUrls = options.objectUrls ?? null;
  }

  /** Why `file` would be refused before uploading (type or size), or null. */
  validate(file: File): string | null {
    const reason = uploadRejectionReason(file, { accept: this.accept, maxSize: this.maxSize });
    if (!reason) return null;
    const messages = getMessages(this.editor).media;
    return reason.code === "type"
      ? format(messages.refusedType, { type: reason.type })
      : format(messages.refusedSize, { size: formatFileSize(reason.maxSize) });
  }

  /**
   * Splits `files` into ones to upload and ones refused by `validate`. The
   * refused ones are reported together: one notice, plus `onUploadError` each.
   */
  filterValid(files: File[]): File[] {
    const valid: File[] = [];
    const refused: { file: File; reason: string }[] = [];
    for (const file of files) {
      const reason = this.validate(file);
      if (reason) refused.push({ file, reason });
      else valid.push(file);
    }
    if (refused.length) {
      const message =
        refused.length === 1
          ? getMessages(this.editor).media.refusedOne
          : format(getMessages(this.editor).media.refusedMany, { count: refused.length });
      this.notices = [
        ...this.notices,
        {
          id: createUploadId(),
          message,
          fileNames: refused.map(({ file, reason }) => `${file.name} — ${reason}`),
        },
      ];
      this.emit();
      for (const { file, reason } of refused) this.onUploadError?.(new Error(reason), file);
    }
    return valid;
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
    return resolvePlaceholderStatus(attrs, {
      task: typeof id === "string" ? this.tasks.get(id) : undefined,
      clientId: this.clientId(),
      now,
      isUploaderActive: (clientId) => this.isUploaderActive(clientId),
    });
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
   * Stores `file` and returns its URL. Does not insert a block.
   * Rejects when uploads are unavailable or the file fails `validate`.
   */
  upload(file: File): Promise<UploadFileResult> {
    if (this.unavailableReason) return Promise.reject(new Error(this.unavailableReason));
    const reason = this.validate(file);
    if (reason) return Promise.reject(new Error(reason));
    return this.uploadFile(file, {
      onProgress() {},
      signal: new AbortController().signal,
    });
  }

  /**
   * Uploads `file` into the empty block at `pos`. Refuses a block with a src
   * or with someone's live upload, so a collaborator's placeholder is never
   * taken over.
   */
  uploadToNode(pos: number, file: File): string | null {
    if (this.unavailableReason) return null;
    const node = this.editor.state.doc.nodeAt(pos);
    if (!node || !this.isFillable(node)) return null;
    if (!this.filterValid([file]).length) return null;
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
    const placed = this.findNode(id);
    if (placed) this.positions.set(id, placed.pos);
    this.set({ id, file, status: "uploading", progress: 0, error: null, removeOnError });
    // A retry starts a new attempt; a first start already wrote the time with the placeholder.
    if (this.heartbeats.has(id)) this.touch(id);
    else this.heartbeats.set(id, Date.now());

    this.uploadFile(file, {
      signal: controller.signal,
      onProgress: (pct) => {
        const task = this.tasks.get(id);
        if (!task || controller.signal.aborted) return;
        this.set({ ...task, progress: Math.max(0, Math.min(100, pct)) });
        if (Date.now() - (this.heartbeats.get(id) ?? 0) >= UPLOAD_HEARTBEAT_MS) this.touch(id);
      },
    }).then(
      (result) => {
        if (controller.signal.aborted) {
          // The block went away while the file was stored; don't leave an object URL behind.
          this.objectUrls?.release(result.url);
          return;
        }
        this.finish(id);
        this.updateNode(id, (node) => attrsFromUpload(node.type.name, result, file));
      },
      (error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return;
        const task = this.tasks.get(id);
        if (!task) return;
        const fallback = getMessages(this.editor).media.uploadError;
        const failure = error instanceof Error ? error : new Error(fallback);
        // Keep the block, with the message, Retry and Remove (see MediaUploadStatus).
        this.controllers.delete(id);
        this.set({ ...task, status: "error", error: failure.message || fallback });
        this.onUploadError?.(failure, file);
      },
    );
  }

  /** Moves the block's `uploadStartedAt` to now, so collaborators keep seeing a live upload. */
  private touch(id: string) {
    const now = Date.now();
    this.heartbeats.set(id, now);
    this.updateNode(id, () => ({ uploadStartedAt: now }));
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

  /**
   * Called after every doc change: aborts uploads whose placeholder is gone
   * (deleted, or removed by undo) and forgets their tasks so the File is
   * released. A placeholder that comes back later (redo) has no task and
   * shows as an empty block.
   */
  /** Moves stored placeholder positions through `transactions` so a later check can use `nodeAt`. */
  mapUploadPositions(transactions: readonly { docChanged: boolean; mapping: { mapResult: (pos: number, assoc: number) => { deleted: boolean; pos: number } } }[]) {
    if (!this.positions.size) return;
    for (const tr of transactions) {
      if (!tr.docChanged) continue;
      for (const [id, pos] of this.positions) {
        const mapped = tr.mapping.mapResult(pos, 1);
        if (mapped.deleted) this.positions.delete(id);
        else this.positions.set(id, mapped.pos);
      }
    }
  }

  syncWithDoc(doc: PMNode) {
    if (!this.tasks.size) return;
    let changed = false;
    for (const id of [...this.tasks.keys()]) {
      const pos = this.positions.get(id);
      const node = pos == null ? null : doc.nodeAt(pos);
      if (node?.attrs.uploadId === id) continue;
      const found = this.findNode(id);
      if (found) {
        this.positions.set(id, found.pos);
        continue;
      }
      this.controllers.get(id)?.abort();
      this.controllers.delete(id);
      this.tasks.delete(id);
      this.heartbeats.delete(id);
      changed = true;
    }
    if (changed) this.emit();
  }

  destroy() {
    for (const controller of this.controllers.values()) controller.abort();
    this.controllers.clear();
    this.tasks.clear();
    this.heartbeats.clear();
    this.positions.clear();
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
    this.heartbeats.delete(id);
    this.positions.delete(id);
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
    // Ask AI holds EditorLock, and suggestion viewing rejects local edits.
    // `finish` has already dropped the task, so a filtered dispatch would leave
    // the block on `src: null` with a dangling uploadId.
    const tr = allowWhileLocked(build(this.editor.state.tr).setMeta("addToHistory", false).setMeta("blockcnUpload", true));
    this.editor.view.dispatch(tr);
  }
}

/** The editor's upload manager, or `null` when `MediaUpload` isn't registered. */
export function getUploadManager(editor: Editor): UploadManager | null {
  const storage = (editor.storage as unknown as Record<string, { manager?: UploadManager } | undefined>)
    .mediaUpload;
  return storage?.manager ?? null;
}
