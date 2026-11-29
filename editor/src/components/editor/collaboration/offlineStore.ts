import type * as Y from "yjs";

/** Persists one room in IndexedDB. The module loads only when offline mode is on. */
export function attachOfflineStore(doc: Y.Doc, room: string): Promise<{ destroy: () => Promise<void> }> {
  return import("y-indexeddb").then(({ IndexeddbPersistence }) => new IndexeddbPersistence(`blockcn:${room}`, doc));
}
