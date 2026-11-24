import { Extension } from "@tiptap/core";
import { Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { dropPoint } from "@tiptap/pm/transform";
import type { EditorView } from "@tiptap/pm/view";
import { createObjectUrlUpload, mediaNodeTypeForFile, type ObjectUrlUpload, type UploadFileFn } from "../../lib/mediaUpload";
import { getMessages } from "../../editor-core/i18n/I18n";
import { insertDataUrlImages, insertObjectUrlImages, splitPastedImages, type PasteImagesAs } from "./pasteImages";
import { CLEARED_UPLOAD_ATTRS } from "./placeholderStatus";
import { UploadManager, createUploadId, isCollaborativeEditor, type UploadErrorHandler } from "./uploadManager";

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

/** Shown instead of uploading when a shared document has no `uploadFile`. */
export const COLLABORATIVE_UPLOAD_UNAVAILABLE = "Uploads need an upload endpoint in shared documents.";

export {
  CLEARED_UPLOAD_ATTRS,
  UPLOAD_HEARTBEAT_MS,
  UPLOAD_STALE_MS,
  type PlaceholderStatus,
  type UploadNotice,
  type UploadTask,
} from "./placeholderStatus";
export {
  UploadManager,
  attrsFromUpload,
  createUploadId,
  getUploadManager,
  isCollaborativeEditor,
  type UploadErrorHandler,
  type UploadManagerOptions,
} from "./uploadManager";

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

  // A locked editor or suggestion viewing drops the insert. Don't start an
  // upload whose placeholder never landed.
  for (const { id, file } of placeholders) {
    if (uploadInDocument(view.state.doc, id)) manager.start(id, file, true);
  }
  return true;
}

function uploadInDocument(doc: PMNode, id: string): boolean {
  let found = false;
  doc.descendants((node) => {
    if (node.attrs.uploadId === id) found = true;
    return !found;
  });
  return found;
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
  if (!urls.isActive()) return null;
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
const MEDIA_NODES = new Set(["image", "videoBlock", "audioBlock", "fileBlock", "linkBlock"]);

function transactionTouchesMedia(tr: Transaction): boolean {
  const event = tr.getMeta("uiEvent");
  if (event === "paste" || event === "drop") return true;
  for (const step of tr.steps) {
    const slice = "slice" in step ? (step as { slice: Slice }).slice : null;
    if (!slice) continue;
    let found = false;
    slice.content.descendants((node: PMNode) => {
      if (MEDIA_NODES.has(node.type.name) || typeof node.attrs.uploadId === "string") {
        found = true;
        return false;
      }
      return true;
    });
    if (found) return true;
  }
  return false;
}

function stripCopiedPlaceholders(
  transactions: readonly Transaction[],
  oldState: EditorState,
  newState: EditorState,
): Transaction | null {
  if (transactions.some((tr) => tr.getMeta("y-sync$"))) return null;
  if (!transactions.some(transactionTouchesMedia)) return null;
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
  /** `upload` keeps the placeholder path. `dataUrl` and `objectUrl` insert images directly. */
  pasteImagesAs?: PasteImagesAs;
  /** Data URLs larger than this are skipped. Defaults to 1 MB. */
  dataUrlMaxBytes?: number;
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
      pasteImagesAs: undefined,
      dataUrlMaxBytes: undefined,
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
    const pasteAs = this.options.pasteImagesAs;
    const dataUrlMaxBytes = this.options.dataUrlMaxBytes;
    return [
      new Plugin({
        key: mediaUploadPluginKey,
        // Copies of a placeholder lose its upload; object URLs no block uses are released, and a restored block (undo) gets a fresh one.
        appendTransaction(transactions, oldState, newState) {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          manager()?.mapUploadPositions(transactions);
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
            const { images, rest } = splitPastedImages(files, pasteAs);
            if (images.length && pasteAs === "objectUrl") insertObjectUrlImages(view, images);
            if (images.length && pasteAs === "dataUrl") void insertDataUrlImages(view, images, dataUrlMaxBytes);
            if (!rest.length && images.length) return true;
            const queued = rest.length ? rest : files;
            if (current.unavailableReason) {
              current.notify(getMessages(editor).media.unavailable, queued);
              return true;
            }
            return insertMediaFiles(view, current, queued);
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
