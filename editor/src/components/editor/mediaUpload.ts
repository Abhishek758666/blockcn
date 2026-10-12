import { Extension, type Editor } from "@tiptap/core";
import { Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { dropPoint } from "@tiptap/pm/transform";
import type { EditorView } from "@tiptap/pm/view";
import {
  DEFAULT_UPLOAD_ACCEPT,
  DEFAULT_UPLOAD_MAX_SIZE,
  createObjectUrlUpload,
  isServerUploader,
  mediaNodeTypeForFile,
  formatFileSize,
  uploadRejectionReason,
  type ObjectUrlUpload,
  type UploadFileFn,
  type UploadFileResult,
} from "../../lib/mediaUpload";
import { getMessages } from "../../editor-core/i18n/I18n";
import { format } from "../../editor-core/i18n/messages";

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

/**
 * While an upload makes progress, its `uploadStartedAt` is moved forward at
 * most this often, so a long upload isn't treated as abandoned by others.
 */
export const UPLOAD_HEARTBEAT_MS = 60 * 1000;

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
  /**
   * Paste/drop placeholders: Cancel/Remove deletes the block. Upload-tab
   * blocks go back to their empty state instead. Either way a failure keeps
   * the block in an error state with Retry and Remove.
   */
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
  syncWithDoc(doc: PMNode) {
    if (!this.tasks.size) return;
    const present = new Set<string>();
    doc.descendants((node) => {
      const id = node.attrs.uploadId;
      if (typeof id === "string") present.add(id);
      return true;
    });
    let changed = false;
    for (const id of [...this.tasks.keys()]) {
      if (present.has(id)) continue;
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
  if (!files.some((file) => blockTypeFor(view, file))) return false;
  const placeholders = manager.filterValid(files).flatMap((file) => {
    const type = blockTypeFor(view, file);
    if (!type) return [];
    const id = createUploadId();
    const attrs: Record<string, unknown> = manager.placeholderAttrs(id);
    if (type.name === "fileBlock") attrs.name = file.name;
    return [{ id, file, node: type.create(attrs) }];
  });
  // Every file was refused (and reported); the paste/drop is still handled.
  if (!placeholders.length) return true;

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

/**
 * Whether a paste with files is really a text paste. Office apps put the
 * text as HTML plus a picture of it, so HTML wins. Finder/Explorer put the
 * copied files' names (or paths) in text/plain, which shouldn't stop the
 * upload; any other plain text wins.
 */
function prefersText(data: DataTransfer | null, files: File[]): boolean {
  if (!data) return false;
  if (data.getData("text/html")) return true;
  const lines = data
    .getData("text/plain")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return false;
  const names = files.map((file) => file.name);
  const isFileName = (line: string) =>
    names.some((name) => line === name || line.endsWith(`/${name}`) || line.endsWith(`\\${name}`));
  return !lines.every(isFileName);
}

/** Releases object URLs no block uses and revives released ones that are back (undo). */
function syncObjectUrls(state: EditorState, urls: ObjectUrlUpload): Transaction | null {
  const inDoc = new Set<string>();
  const revive: { pos: number; next: string }[] = [];
  state.doc.descendants((node, pos) => {
    const src = node.attrs.src;
    if (typeof src !== "string" || !src.startsWith("blob:")) return true;
    if (urls.isLive(src)) {
      inDoc.add(src);
    } else {
      const next = urls.revive(src);
      if (next) {
        inDoc.add(next);
        revive.push({ pos, next });
      }
    }
    return true;
  });
  urls.releaseUnused(inDoc);
  if (!revive.length) return null;
  const tr = state.tr;
  for (const { pos, next } of revive) tr.setNodeAttribute(pos, "src", next);
  return tr.setMeta("addToHistory", false);
}

/**
 * Keeps an upload tied to exactly one block. A copy of a placeholder (Mod-D,
 * Duplicate, copy and paste, Alt-drag) loses the upload attrs and becomes a
 * plain empty block, so deleting the original still aborts the upload. The
 * block that maps from the original's position keeps them, so a move keeps
 * uploading. A pasted placeholder whose original isn't in the document (cut
 * and paste, or from another document) is stripped as well. Remote (Yjs)
 * changes are left to the client that made them.
 */
function stripCopiedPlaceholders(
  transactions: readonly Transaction[],
  oldState: EditorState,
  newState: EditorState,
): Transaction | null {
  if (transactions.some((tr) => tr.getMeta("y-sync$"))) return null;
  const found = new Map<string, number[]>();
  newState.doc.descendants((node, pos) => {
    const id = node.attrs.uploadId;
    if (typeof id === "string" && id) found.set(id, [...(found.get(id) ?? []), pos]);
    return true;
  });
  if (!found.size) return null;
  const pasted = transactions.some((tr) => tr.getMeta("uiEvent") === "paste");
  if (!pasted && [...found.values()].every((positions) => positions.length === 1)) return null;

  const before = new Map<string, number>();
  oldState.doc.descendants((node, pos) => {
    const id = node.attrs.uploadId;
    if (typeof id === "string" && id && !before.has(id)) before.set(id, pos);
    return true;
  });
  const map = (pos: number) => {
    let mapped: number | null = pos;
    for (const tr of transactions) {
      if (mapped === null) break;
      const result = tr.mapping.mapResult(mapped, 1);
      mapped = result.deleted ? null : result.pos;
    }
    return mapped;
  };

  const strip: number[] = [];
  for (const [id, positions] of found) {
    const old = before.get(id);
    if (old === undefined) {
      // New to this document: only a paste brings in someone else's placeholder.
      if (pasted) strip.push(...positions);
      continue;
    }
    if (positions.length === 1) continue;
    const mapped = map(old);
    const keep = mapped !== null && positions.includes(mapped) ? mapped : positions[0];
    strip.push(...positions.filter((pos) => pos !== keep));
  }
  if (!strip.length) return null;
  const tr = newState.tr;
  for (const pos of strip) {
    const node = tr.doc.nodeAt(pos)!;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...CLEARED_UPLOAD_ATTRS });
  }
  return tr.setMeta("addToHistory", false);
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
  /**
   * Files allowed before uploading: MIME types, `type/*` wildcards or `.ext`.
   * With `uploadFile` from `createUploadFile` (the example server's client),
   * defaults to that server's list (`DEFAULT_UPLOAD_ACCEPT`); with any other
   * uploader, or none, defaults to `null`, which allows any file. Refused files never upload and are reported in one notice
   * per paste or drop.
   */
  accept?: readonly string[] | null;
  /** Largest file in bytes. Defaults to 10 MB with `createUploadFile` (like the example server), otherwise `null` (no limit). */
  maxSize?: number | null;
  /**
   * Called for each file that fails, before upload (type, size) or from
   * `uploadFile`. The block keeps an error state with Retry and Remove either way.
   */
  onUploadError?: UploadErrorHandler;
}

interface MediaUploadStorage {
  manager: UploadManager | null;
}

const mediaUploadPluginKey = new PluginKey("mediaUpload");

/** Upload support for media blocks: the task manager plus file paste and drop. */
export const MediaUpload = Extension.create<MediaUploadOptions, MediaUploadStorage>({
  name: "mediaUpload",

  addOptions() {
    return {
      uploadFile: undefined,
      collaborative: undefined,
      isUploaderActive: undefined,
      accept: undefined,
      maxSize: undefined,
      onUploadError: undefined,
    };
  },

  addStorage() {
    return { manager: null };
  },

  onBeforeCreate() {
    const { uploadFile, isUploaderActive, accept, maxSize, onUploadError } = this.options;
    const shared = { isUploaderActive, accept, maxSize, onUploadError };
    const collaborative = this.options.collaborative ?? isCollaborativeEditor(this.editor);
    if (uploadFile) {
      this.storage.manager = new UploadManager(this.editor, uploadFile, shared);
    } else if (collaborative) {
      const refuse: UploadFileFn = () => Promise.reject(new Error(COLLABORATIVE_UPLOAD_UNAVAILABLE));
      this.storage.manager = new UploadManager(this.editor, refuse, {
        ...shared,
        unavailableReason: COLLABORATIVE_UPLOAD_UNAVAILABLE,
      });
    } else {
      const fallback = createObjectUrlUpload();
      this.storage.manager = new UploadManager(this.editor, fallback, {
        ...shared,
        cleanup: fallback.revokeAll,
        objectUrls: fallback,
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
    const editor = this.editor;
    return [
      new Plugin({
        key: mediaUploadPluginKey,
        // Copies of a placeholder lose its upload; object URLs no block uses are released, and a restored block (undo) gets a fresh one.
        appendTransaction(transactions, oldState, newState) {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          // ProseMirror runs this again for the stripping transaction, so the URL sync sees its result.
          const stripped = stripCopiedPlaceholders(transactions, oldState, newState);
          if (stripped) return stripped;
          const urls = manager()?.objectUrls;
          return urls ? syncObjectUrls(newState, urls) : null;
        },
        view: () => ({
          update(view, previous) {
            if (!view.state.doc.eq(previous.doc)) manager()?.syncWithDoc(view.state.doc);
          },
        }),
        props: {
          handlePaste(view, event) {
            const files = filesFrom(event.clipboardData);
            const current = manager();
            if (!files.length || !current || prefersText(event.clipboardData, files)) return false;
            if (current.unavailableReason) {
              current.notify(getMessages(editor).media.unavailable, files);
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
              current.notify(getMessages(editor).media.unavailable, files);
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
