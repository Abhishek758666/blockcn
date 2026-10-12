import { mkdirSync } from "node:fs";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import Database from "better-sqlite3";
import { assertValidRoomName } from "./rooms.js";

/**
 * Where collaborative documents live between sessions. `update` is a full
 * Yjs state update (`Y.encodeStateAsUpdate`); `load` returns the last one
 * stored, or null for a new room. Names are validated room names.
 */
export interface Storage {
  load(name: string): Promise<Uint8Array | null>;
  store(name: string, update: Uint8Array): Promise<void>;
  /** Release resources on shutdown, after the last store. */
  close?(): Promise<void> | void;
}

/**
 * One `room-<hex>.bin` file per room under `dir`, where `<hex>` is the room
 * name's UTF-8 bytes. Hex keeps `Team` and `team` apart on case-insensitive
 * filesystems (macOS, Windows), which would otherwise share a file and let a
 * token for one room read the other. Writes go to a temp file first, so a
 * crash can't leave a torn file.
 */
export class FileStorage implements Storage {
  readonly dir: string;

  constructor(dir: string) {
    this.dir = path.resolve(dir);
  }

  private file(name: string): string {
    assertValidRoomName(name);
    return path.join(this.dir, `room-${Buffer.from(name, "utf8").toString("hex")}.bin`);
  }

  /** The pre-hex file name (`encodeURIComponent(name).bin`), read until the room is next stored. */
  private legacyFileName(name: string): string {
    return `${encodeURIComponent(name)}.bin`;
  }

  async load(name: string): Promise<Uint8Array | null> {
    const current = await readIfExists(this.file(name));
    if (current) return current;
    // Only open a legacy file whose directory entry matches the name exactly:
    // on a case-insensitive filesystem "team.bin" would also open "Team.bin".
    const legacy = this.legacyFileName(name);
    let entries: string[];
    try {
      entries = await readdir(this.dir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
    if (!entries.includes(legacy)) return null;
    return readIfExists(path.join(this.dir, legacy));
  }

  async store(name: string, update: Uint8Array): Promise<void> {
    const file = this.file(name);
    await mkdir(this.dir, { recursive: true });
    const temp = `${file}.${randomUUID()}.tmp`;
    await writeFile(temp, update);
    await rename(temp, file);
  }
}

async function readIfExists(file: string): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await readFile(file));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** All rooms in one SQLite database (WAL mode). Good for a single server process. */
export class SqliteStorage implements Storage {
  private db: Database.Database;
  private loadStmt: Database.Statement<[string], { data: Buffer }>;
  private storeStmt: Database.Statement<[string, Buffer, number]>;

  constructor(file: string) {
    if (file !== ":memory:") mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    this.db = new Database(file);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("synchronous = NORMAL");
    this.db.exec(`CREATE TABLE IF NOT EXISTS documents (
      name TEXT PRIMARY KEY,
      data BLOB NOT NULL,
      updated_at INTEGER NOT NULL
    )`);
    this.loadStmt = this.db.prepare("SELECT data FROM documents WHERE name = ?");
    this.storeStmt = this.db.prepare(
      `INSERT INTO documents (name, data, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    );
  }

  async load(name: string): Promise<Uint8Array | null> {
    assertValidRoomName(name);
    const row = this.loadStmt.get(name);
    return row ? new Uint8Array(row.data) : null;
  }

  async store(name: string, update: Uint8Array): Promise<void> {
    assertValidRoomName(name);
    this.storeStmt.run(name, Buffer.from(update), Date.now());
  }

  close(): void {
    if (this.db.open) this.db.close();
  }
}

/**
 * COLLAB_STORAGE=file (default) keeps one file per room in COLLAB_DATA_DIR.
 * COLLAB_STORAGE=sqlite uses COLLAB_SQLITE_PATH (default data/collab.sqlite).
 */
export function createStorage(env: NodeJS.ProcessEnv = process.env): Storage {
  const kind = (env.COLLAB_STORAGE || "file").toLowerCase();
  if (kind === "file") return new FileStorage(env.COLLAB_DATA_DIR || "data");
  if (kind === "sqlite") return new SqliteStorage(env.COLLAB_SQLITE_PATH || "data/collab.sqlite");
  throw new Error(`Unknown COLLAB_STORAGE "${env.COLLAB_STORAGE}". Use file or sqlite.`);
}

export function describeStorage(storage: Storage): string {
  if (storage instanceof FileStorage) return `files in ${storage.dir}`;
  if (storage instanceof SqliteStorage) return "SQLite";
  return "custom storage";
}
