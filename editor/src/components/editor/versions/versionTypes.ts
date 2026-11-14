/** Someone who edited since the previous snapshot, or who recorded it. */
export interface VersionAuthor {
  id: string;
  name: string;
}

/** A saved version without its snapshot bytes. */
export interface VersionMeta {
  id: string;
  createdAt: number;
  authors: VersionAuthor[];
  /** A name someone gave this version, or null. */
  name: string | null;
  /** `yjs` needs the collaborative document to restore. `json` is the document itself. */
  kind: "json" | "yjs";
}

/** A version plus its snapshot: a JSON document, or base64 `Y.encodeSnapshot`. */
export interface VersionRecord extends VersionMeta {
  data: string;
}

/**
 * Where versions live. `list` is newest first. `save` inserts or replaces by id.
 * `checkout` loads a version in order to write it back; the server store uses it
 * to require write permission. Stores that omit it restore through `get`.
 */
export interface VersionStorage {
  list(): Promise<VersionMeta[]>;
  get(id: string): Promise<VersionRecord | null>;
  save(version: VersionRecord): Promise<void>;
  delete(id: string): Promise<void>;
  checkout?(id: string): Promise<VersionRecord | null>;
}

export const DEFAULT_VERSION_INTERVAL_MS = 5 * 60 * 1000;

/** One step of a text diff. Equal parts are unchanged. */
export interface DiffPart {
  type: "equal" | "insert" | "delete";
  text: string;
}
