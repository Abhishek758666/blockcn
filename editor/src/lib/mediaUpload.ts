import type { MediaKind } from "@/lib/mediaUrl";

export interface UploadFileOptions {
  /** Report progress as a percentage (0–100). */
  onProgress(pct: number): void;
  /** Aborted when the user cancels or the block is removed. */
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

/**
 * Fallback when no `uploadFile` is configured: the file stays in this tab as
 * an object URL. It is gone after a reload and means nothing to anyone else,
 * so it is for demos only.
 */
export function createObjectUrlUpload(): UploadFileFn & { revokeAll(): void } {
  const urls = new Set<string>();
  let warned = false;
  const upload: UploadFileFn = async (file, { onProgress, signal }) => {
    if (signal.aborted) throw new DOMException("Upload cancelled", "AbortError");
    if (import.meta.env.DEV && !warned) {
      warned = true;
      console.warn(
        "blockcn media: no uploadFile configured, so files are kept as object URLs that only work in this tab until reload. Pass createMediaExtensions({ uploadFile }) to store them.",
      );
    }
    const url = URL.createObjectURL(file);
    urls.add(url);
    onProgress(100);
    return { url, name: file.name, size: file.size, mimeType: file.type || undefined };
  };
  return Object.assign(upload, {
    revokeAll() {
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    },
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

  return (file, opts) => {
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
}
