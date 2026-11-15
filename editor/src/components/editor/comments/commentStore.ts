import type { CommentEntry, CommentStore, CommentThread, CommentThreadStatus } from "./commentTypes";

function byCreated<T extends { createdAt: number; id: string }>(a: T, b: T) {
  return a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

class Listeners {
  private set = new Set<() => void>();
  add(listener: () => void) {
    this.set.add(listener);
    return () => {
      this.set.delete(listener);
    };
  }
  emit() {
    for (const listener of [...this.set]) listener();
  }
}

export interface MemoryCommentStoreOptions {
  /** Threads to start with, e.g. loaded from your backend. */
  threads?: readonly CommentThread[];
  /** Called with every thread after each change. Save them here. */
  onChange?: (threads: readonly CommentThread[]) => void;
}

/** Threads kept in memory. Pass `onChange` to persist them yourself. */
export function createMemoryCommentStore(options: MemoryCommentStoreOptions = {}): CommentStore {
  let threads: readonly CommentThread[] = [...(options.threads ?? [])].sort(byCreated);
  const listeners = new Listeners();
  const commit = (next: CommentThread[]) => {
    threads = next.sort(byCreated);
    options.onChange?.(threads);
    listeners.emit();
  };
  const updateThread = (threadId: string, update: (thread: CommentThread) => CommentThread | null) => {
    const index = threads.findIndex((thread) => thread.id === threadId);
    if (index < 0) return;
    const next = [...threads];
    const replaced = update(threads[index]);
    if (replaced) next[index] = replaced;
    else next.splice(index, 1);
    commit(next);
  };
  return {
    list: () => threads,
    get: (threadId) => threads.find((thread) => thread.id === threadId),
    createThread(thread) {
      if (threads.some((existing) => existing.id === thread.id)) return;
      commit([...threads, { ...thread, comments: [...thread.comments].sort(byCreated) }]);
    },
    addComment(threadId, comment) {
      updateThread(threadId, (thread) => ({ ...thread, comments: [...thread.comments, comment].sort(byCreated) }));
    },
    updateComment(threadId, commentId, body, editedAt) {
      updateThread(threadId, (thread) => ({
        ...thread,
        comments: thread.comments.map((comment) => (comment.id === commentId ? { ...comment, body, editedAt } : comment)),
      }));
    },
    deleteComment(threadId, commentId) {
      updateThread(threadId, (thread) => ({ ...thread, comments: thread.comments.filter((comment) => comment.id !== commentId) }));
    },
    setStatus(threadId, status) {
      updateThread(threadId, (thread) => (thread.status === status ? thread : { ...thread, status }));
    },
    deleteThread(threadId) {
      updateThread(threadId, () => null);
    },
    subscribe: (listener) => listeners.add(listener),
  };
}

/** The parts of a `Y.Map` this store uses. Typed here so the add-on does not need yjs installed. */
export interface YMapLike {
  get(key: string): unknown;
  set(key: string, value: unknown): unknown;
  has(key: string): boolean;
  delete(key: string): void;
  forEach(callback: (value: unknown, key: string) => void): void;
  observeDeep(callback: () => void): void;
  unobserveDeep(callback: () => void): void;
}

/** The parts of a `Y.Doc` this store uses. A real `Y.Doc` fits. */
export interface YDocLike {
  getMap(name: string): YMapLike;
  transact(fn: () => void): unknown;
}

type YMapCtor = new () => YMapLike;

function readComment(value: unknown): CommentEntry | null {
  const map = value as YMapLike;
  if (!map || typeof map.get !== "function") return null;
  const author = map.get("author") as CommentEntry["author"] | undefined;
  const id = map.get("id");
  if (typeof id !== "string" || !author) return null;
  const editedAt = map.get("editedAt");
  return {
    id,
    author,
    body: String(map.get("body") ?? ""),
    createdAt: Number(map.get("createdAt") ?? 0),
    editedAt: typeof editedAt === "number" ? editedAt : null,
  };
}

function readThread(value: unknown): CommentThread | null {
  const map = value as YMapLike;
  if (!map || typeof map.get !== "function") return null;
  const id = map.get("id");
  if (typeof id !== "string") return null;
  const comments = map.get("comments") as YMapLike | undefined;
  const entries: CommentEntry[] = [];
  comments?.forEach((comment) => {
    const entry = readComment(comment);
    if (entry) entries.push(entry);
  });
  return {
    id,
    status: map.get("status") === "resolved" ? "resolved" : "open",
    quote: String(map.get("quote") ?? ""),
    createdAt: Number(map.get("createdAt") ?? 0),
    comments: entries.sort(byCreated),
  };
}

/**
 * Threads in a `Y.Map` named `name` on the collaboration document, so every
 * client sees the same ones and they are saved with the document. Each thread
 * and each comment is its own nested map, so concurrent replies and edits merge.
 */
export function createYjsCommentStore(doc: YDocLike, name = "blockcn-comments"): CommentStore {
  const root = doc.getMap(name);
  // The doc's own Y.Map class, so this file does not import a second copy of yjs.
  const YMap = (root as unknown as { constructor: YMapCtor }).constructor;
  const listeners = new Listeners();
  let snapshot: readonly CommentThread[] = [];
  const refresh = () => {
    const next: CommentThread[] = [];
    root.forEach((value) => {
      const thread = readThread(value);
      if (thread) next.push(thread);
    });
    snapshot = next.sort(byCreated);
  };
  refresh();
  const onDeep = () => {
    refresh();
    listeners.emit();
  };
  root.observeDeep(onDeep);
  const threadMap = (threadId: string) => root.get(threadId) as YMapLike | undefined;
  const commentsOf = (threadId: string) => threadMap(threadId)?.get("comments") as YMapLike | undefined;
  const writeComment = (target: YMapLike, comment: CommentEntry) => {
    const map = new YMap();
    target.set(comment.id, map);
    map.set("id", comment.id);
    map.set("author", { ...comment.author });
    map.set("body", comment.body);
    map.set("createdAt", comment.createdAt);
    map.set("editedAt", comment.editedAt);
  };
  return {
    list: () => snapshot,
    get: (threadId) => snapshot.find((thread) => thread.id === threadId),
    createThread(thread) {
      if (root.has(thread.id)) return;
      doc.transact(() => {
        const map = new YMap();
        root.set(thread.id, map);
        map.set("id", thread.id);
        map.set("status", thread.status);
        map.set("quote", thread.quote);
        map.set("createdAt", thread.createdAt);
        const comments = new YMap();
        map.set("comments", comments);
        for (const comment of thread.comments) writeComment(comments, comment);
      });
    },
    addComment(threadId, comment) {
      const comments = commentsOf(threadId);
      if (comments) doc.transact(() => writeComment(comments, comment));
    },
    updateComment(threadId, commentId, body, editedAt) {
      const comment = commentsOf(threadId)?.get(commentId) as YMapLike | undefined;
      if (!comment) return;
      doc.transact(() => {
        comment.set("body", body);
        comment.set("editedAt", editedAt);
      });
    },
    deleteComment(threadId, commentId) {
      commentsOf(threadId)?.delete(commentId);
    },
    setStatus(threadId, status: CommentThreadStatus) {
      const map = threadMap(threadId);
      if (map && map.get("status") !== status) map.set("status", status);
    },
    deleteThread(threadId) {
      root.delete(threadId);
    },
    subscribe: (listener) => listeners.add(listener),
    destroy() {
      root.unobserveDeep(onDeep);
    },
  };
}
