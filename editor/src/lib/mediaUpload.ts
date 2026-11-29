import type { MediaKind } from "./mediaUrl";

export interface UploadFileOptions {
  /** Report progress as a percentage (0–100). */
  onProgress(pct: number): void;
  /** Aborted when the user cancels, or when the placeholder block is deleted (including by undo). */
  signal: AbortSignal;
}

export interface UploadFileResult {
  url: string;
  name?: string;
  size?: number;
  mimeType?: string;
}

/** Uploads one file and resolves with where it now lives. Reject to show an error. */
export type UploadFileFn = (
  file: File,
  opts: UploadFileOptions,
) => Promise<UploadFileResult>;

/** Media node names a file can become. */
export type UploadNodeType = "image" | "videoBlock" | "audioBlock" | "fileBlock";

/** Picks the block for a file from its MIME type. Anything unknown becomes a file block. */
export function mediaNodeTypeForFile(file: Pick<File, "type">): UploadNodeType {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "videoBlock";
  if (file.type.startsWith("audio/")) return "audioBlock";
  return "fileBlock";
}

/** `accept` value for a block's file input. */
export function acceptForKind(kind: MediaKind): string | undefined {
  switch (kind) {
    case "image":
      return "image/*";
    case "video":
      return "video/*";
    case "audio":
      return "audio/*";
    default:
      return undefined;
  }
}

/** Returns an error when a file can't go into a block of this kind. */
export function validateUploadFile(
  kind: MediaKind,
  file: Pick<File, "type">,
): string | null {
  const accept = acceptForKind(kind);
  if (!accept) return null;
  if (file.type.startsWith(accept.replace("*", ""))) return null;
  return `Choose ${kind === "image" ? "an image" : kind === "audio" ? "an audio" : "a video"} file.`;
}

/**
 * MIME types the example server accepts by default (server/src/uploads.ts).
 * `createMediaExtensions({ accept })` defaults to this list when `uploadFile`
 * comes from `createUploadFile`.
 */
export const DEFAULT_UPLOAD_ACCEPT: readonly string[] = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
  "audio/mp4",
  "audio/webm",
  "application/pdf",
  "text/plain",
  "application/zip",
];

/** The example server's default UPLOAD_MAX_BYTES (10 MB). */
export const DEFAULT_UPLOAD_MAX_SIZE = 10 * 1024 * 1024;

const serverUploaders = new WeakSet<UploadFileFn>();

/**
 * Whether `uploadFile` came from `createUploadFile`, the client for the
 * example server. Only those get `DEFAULT_UPLOAD_ACCEPT` and
 * `DEFAULT_UPLOAD_MAX_SIZE` by default; any other uploader's limits are its own.
 */
export function isServerUploader(uploadFile: UploadFileFn | undefined): boolean {
  return Boolean(uploadFile && serverUploaders.has(uploadFile));
}

/** Whether `file` matches an accept list of MIME types, `type/*` wildcards or `.ext` suffixes. */
export function fileMatchesAccept(file: Pick<File, "type" | "name">, accept: readonly string[]): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return accept.some((entry) => {
    const rule = entry.trim().toLowerCase();
    if (!rule) return false;
    if (rule === "*" || rule === "*/*") return true;
    if (rule.startsWith(".")) return name.endsWith(rule);
    if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

/**
 * Why `file` can't be uploaded under these limits, or null. `accept: null`
 * and `maxSize: null` turn a check off.
 */
export function uploadRejection(
  file: Pick<File, "type" | "name" | "size">,
  limits: { accept: readonly string[] | null; maxSize: number | null },
): string | null {
  const reason = uploadRejectionReason(file, limits);
  if (reason?.code === "type") return `Files of type ${reason.type} are not allowed.`;
  if (reason?.code === "size") return `File is larger than ${formatFileSize(reason.maxSize)}.`;
  return null;
}

/** `uploadRejection` as data, for translating: which limit the file breaks. */
export function uploadRejectionReason(
  file: Pick<File, "type" | "name" | "size">,
  { accept, maxSize }: { accept: readonly string[] | null; maxSize: number | null },
): { code: "type"; type: string } | { code: "size"; maxSize: number } | null {
  if (accept && !fileMatchesAccept(file, accept)) return { code: "type", type: file.type || "unknown" };
  if (maxSize != null && file.size > maxSize) return { code: "size", maxSize };
  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

/** How many released object URLs keep their File, so undo can bring the block back. */
const REVIVABLE_URLS = 20;

export interface ObjectUrlUpload extends UploadFileFn {
  /** Revokes every URL; call on destroy. */
  revokeAll(): void;
  /** Whether `url` was created here and is still live. */
  isLive(url: string): boolean;
  /** Revokes a live URL that no block uses any more. Its File is kept for a while in case undo restores the block. */
  release(url: string): void;
  /**
   * A fresh object URL for a released `url` whose block came back (undo), or
   * null when it can't be restored. Asking again for the same `url` returns
   * the same fresh URL, so several blocks that shared it keep sharing one.
   */
  revive(url: string): string | null;
  /**
   * Given every object URL the document uses, releases live ones that were
   * used before and no longer are. URLs not yet seen in the document (an
   * upload about to fill its block) are left alone.
   */
  releaseUnused(inDoc: ReadonlySet<string>): void;
  /** True when a live or released URL might need a document check. */
  isActive(): boolean;
}

/**
 * Fallback when no `uploadFile` is configured: the file stays in this tab as
 * an object URL. It is gone after a reload and means nothing to anyone else,
 * so it is for demos only. The media extension releases URLs that no block
 * uses (deleted block, replaced src) and revives them if undo restores the
 * block, so files aren't held for the life of the tab.
 */
export function createObjectUrlUpload(): ObjectUrlUpload {
  const live = new Map<string, File>();
  const released = new Map<string, File>();
  /** Released URL → the URL it was revived as, so every block that used it gets the same one. */
  const revivedAs = new Map<string, string>();
  const seen = new Set<string>();
  let warned = false;
  const upload: UploadFileFn = async (file, { onProgress, signal }) => {
    if (signal.aborted) throw new DOMException("Upload cancelled", "AbortError");
    if (process.env.NODE_ENV !== "production" && !warned) {
      warned = true;
      console.warn(
        "blockcn media: no uploadFile configured, so files are kept as object URLs that only work in this tab until reload. Pass createMediaExtensions({ uploadFile }) to store them.",
      );
    }
    const url = URL.createObjectURL(file);
    live.set(url, file);
    onProgress(100);
    return { url, name: file.name, size: file.size, mimeType: file.type || undefined };
  };
  return Object.assign(upload, {
    revokeAll() {
      for (const url of live.keys()) URL.revokeObjectURL(url);
      live.clear();
      released.clear();
      revivedAs.clear();
      seen.clear();
    },
    isLive: (url: string) => live.has(url),
    release(url: string) {
      const file = live.get(url);
      if (!file) return;
      URL.revokeObjectURL(url);
      live.delete(url);
      seen.delete(url);
      released.set(url, file);
      // Oldest first: drop the File behind the oldest released URL.
      if (released.size > REVIVABLE_URLS) released.delete(released.keys().next().value!);
    },
    revive(url: string) {
      const earlier = revivedAs.get(url);
      if (earlier && live.has(earlier)) return earlier;
      const file = released.get(url);
      if (!file) return null;
      released.delete(url);
      const next = URL.createObjectURL(file);
      live.set(next, file);
      revivedAs.set(url, next);
      // Only the newest revivals matter (undo); keep the map as small as the released list.
      if (revivedAs.size > REVIVABLE_URLS) revivedAs.delete(revivedAs.keys().next().value!);
      return next;
    },
    releaseUnused(inDoc: ReadonlySet<string>) {
      for (const url of [...live.keys()]) {
        if (inDoc.has(url)) seen.add(url);
        else if (seen.has(url)) this.release(url);
      }
    },
    isActive: () => live.size > 0 || released.size > 0,
  });
}

export interface CreateUploadFileOptions {
  /** URL that accepts `multipart/form-data` and responds with `{ url, name?, size?, mimeType? }`. */
  endpoint: string;
  /** Form field holding the file. Defaults to `file`. */
  fieldName?: string;
  /** Sent with every upload. */
  headers?: Record<string, string>;
  /**
   * Called before each upload; its headers are merged over `headers`. Use it
   * for a short-lived token, e.g. `async () => ({ Authorization: \`Bearer ${await getUploadToken()}\` })`.
   * Throw to fail the upload with that error.
   */
  getHeaders?: () => Record<string, string> | Promise<Record<string, string>>;
  withCredentials?: boolean;
}

/**
 * An `uploadFile` that POSTs the file to `endpoint` with progress and
 * cancel. Works with the example server's `POST /api/upload`.
 */
export function createUploadFile({
  endpoint,
  fieldName = "file",
  headers = {},
  getHeaders,
  withCredentials = false,
}: CreateUploadFileOptions): UploadFileFn {
  const send = (
    file: File,
    { onProgress, signal }: UploadFileOptions,
    extraHeaders: Record<string, string>,
  ) =>
    new Promise<UploadFileResult>((resolve, reject) => {
      if (signal.aborted) {
        reject(new DOMException("Upload cancelled", "AbortError"));
        return;
      }
      const xhr = new XMLHttpRequest();
      xhr.open("POST", endpoint);
      xhr.withCredentials = withCredentials;
      for (const [key, value] of Object.entries({ ...headers, ...extraHeaders })) {
        xhr.setRequestHeader(key, value);
      }
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      xhr.onload = () => {
        let body: unknown = null;
        try {
          body = JSON.parse(xhr.responseText);
        } catch {
          // Not JSON; handled below.
        }
        if (xhr.status < 200 || xhr.status >= 300) {
          const message =
            body && typeof body === "object" && "error" in body
              ? String((body as { error: unknown }).error)
              : xhr.responseText || `Upload failed (${xhr.status})`;
          reject(new Error(message));
          return;
        }
        if (!body || typeof body !== "object" || typeof (body as UploadFileResult).url !== "string") {
          reject(new Error("Upload response is missing a url."));
          return;
        }
        resolve(body as UploadFileResult);
      };
      xhr.onerror = () => reject(new Error("Network error while uploading."));
      xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
      signal.addEventListener("abort", () => xhr.abort(), { once: true });

      const form = new FormData();
      form.append(fieldName, file, file.name);
      xhr.send(form);
    });

  const uploadFile: UploadFileFn = (file, opts) => {
    if (!getHeaders) return send(file, opts, {});
    let extra: Record<string, string> | Promise<Record<string, string>>;
    try {
      extra = getHeaders();
    } catch (error) {
      return Promise.reject(error);
    }
    // A synchronous getHeaders sends right away, like plain `headers`.
    if (!(extra instanceof Promise)) return send(file, opts, extra);
    return extra.then((resolved) => send(file, opts, resolved));
  };
  serverUploaders.add(uploadFile);
  return uploadFile;
}
