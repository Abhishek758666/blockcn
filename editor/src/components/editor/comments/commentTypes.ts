/** Who wrote a comment. `id` decides who may edit or delete it. */
export interface CommentAuthor {
  id: string;
  name: string;
  /** Hex or CSS color for the author's avatar dot. */
  color?: string;
}

/** One message in a thread. Times are milliseconds since the epoch. */
export interface CommentEntry {
  id: string;
  author: CommentAuthor;
  /** Plain text. Mentions are stored as `@[Label](id)`. */
  body: string;
  createdAt: number;
  editedAt: number | null;
}

export type CommentThreadStatus = "open" | "resolved";

/**
 * A thread. Its anchor is the `comment` mark with the same `threadId` in the
 * document; `quote` is the anchored text when the thread was created, kept so
 * the sidebar can show it after the text changes.
 */
export interface CommentThread {
  id: string;
  status: CommentThreadStatus;
  quote: string;
  createdAt: number;
  /** Oldest first. */
  comments: CommentEntry[];
}

/**
 * Where threads live. `list` must return the same array until something
 * changes, so React can subscribe with `useSyncExternalStore`.
 */
export interface CommentStore {
  list(): readonly CommentThread[];
  get(threadId: string): CommentThread | undefined;
  createThread(thread: CommentThread): void;
  addComment(threadId: string, comment: CommentEntry): void;
  updateComment(threadId: string, commentId: string, body: string, editedAt: number): void;
  deleteComment(threadId: string, commentId: string): void;
  setStatus(threadId: string, status: CommentThreadStatus): void;
  deleteThread(threadId: string): void;
  subscribe(listener: () => void): () => void;
  /** Drops observers this store registered. Stores the app created can omit it. */
  destroy?(): void;
}
