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

/** Attrs that clear a block's placeholder state. */
export const CLEARED_UPLOAD_ATTRS = { uploadId: null, uploaderClientId: null, uploadStartedAt: null };

/** A foreign placeholder older than this is treated as abandoned, even if its uploader is still around. */
export const UPLOAD_STALE_MS = 10 * 60 * 1000;

/**
 * While an upload makes progress, its `uploadStartedAt` is moved forward at
 * most this often, so a long upload isn't treated as abandoned by others.
 */
export const UPLOAD_HEARTBEAT_MS = 60 * 1000;

/** Decides how a placeholder block should render, given this tab's tasks and who is still connected. */
export function resolvePlaceholderStatus(
  attrs: Record<string, unknown>,
  options: {
    task: UploadTask | undefined;
    clientId: number | null;
    now: number;
    isUploaderActive: (clientId: number) => boolean;
  },
): PlaceholderStatus {
  const id = attrs.uploadId;
  if (typeof id !== "string" || !id) return { kind: "none" };
  if (options.task) return { kind: "local", task: options.task };
  const uploader = attrs.uploaderClientId;
  const startedAt = attrs.uploadStartedAt;
  if (
    typeof uploader === "number" &&
    uploader !== options.clientId &&
    typeof startedAt === "number" &&
    options.now - startedAt < UPLOAD_STALE_MS &&
    options.isUploaderActive(uploader)
  ) {
    return { kind: "foreign" };
  }
  return { kind: "stale" };
}
