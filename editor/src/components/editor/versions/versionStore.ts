import type { VersionMeta, VersionRecord, VersionStorage } from "./versionTypes";

export interface MemoryVersionStoreOptions {
  versions?: VersionRecord[];
}

function metaOf(version: VersionRecord): VersionMeta {
  return {
    id: version.id,
    createdAt: version.createdAt,
    authors: version.authors,
    name: version.name,
    kind: version.kind,
  };
}

function byNewest(versions: VersionMeta[]): VersionMeta[] {
  return [...versions].sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1));
}

/** Versions kept in memory. Pass `onChange` if you save them yourself. */
export function createMemoryVersionStore(
  options: MemoryVersionStoreOptions & { onChange?: (versions: VersionRecord[]) => void } = {},
): VersionStorage {
  const records = new Map<string, VersionRecord>((options.versions ?? []).map((version) => [version.id, version]));
  const publish = () => options.onChange?.([...records.values()]);
  return {
    async list() {
      return byNewest([...records.values()].map(metaOf));
    },
    async get(id) {
      return records.get(id) ?? null;
    },
    async save(version) {
      records.set(version.id, version);
      publish();
    },
    async delete(id) {
      records.delete(id);
      publish();
    },
  };
}

export interface ServerVersionStorageOptions {
  /** `http://localhost:8001/api/versions`, with no trailing slash. */
  endpoint: string;
  room: string;
  /** A room token. A function is called on every request. Read can list; write can save and restore. */
  token?: string | (() => string | Promise<string>);
}

async function authHeader(token: ServerVersionStorageOptions["token"]): Promise<Record<string, string>> {
  const value = typeof token === "function" ? await token() : token;
  return value ? { Authorization: `Bearer ${value}` } : {};
}

/**
 * Versions on the example server. `get` is allowed with a read token.
 * `checkout` is `POST /restore`, which requires a write token.
 */
export function createServerVersionStorage(options: ServerVersionStorageOptions): VersionStorage {
  const base = `${options.endpoint.replace(/\/$/, "")}/${encodeURIComponent(options.room)}`;
  async function request(path: string, init: RequestInit): Promise<Response> {
    const headers = await authHeader(options.token);
    const response = await fetch(`${base}${path}`, { ...init, headers: { ...headers, ...init.headers } });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error || `Version request failed (${response.status}).`);
    }
    return response;
  }
  return {
    async list() {
      return (await (await request("", { method: "GET" })).json()) as VersionMeta[];
    },
    async get(id) {
      return (await (await request(`/${encodeURIComponent(id)}`, { method: "GET" })).json()) as VersionRecord;
    },
    async save(version) {
      await request(`/${encodeURIComponent(version.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(version),
      });
    },
    async delete(id) {
      await request(`/${encodeURIComponent(id)}`, { method: "DELETE" });
    },
    async checkout(id) {
      return (await (await request(`/${encodeURIComponent(id)}/restore`, { method: "POST" })).json()) as VersionRecord;
    },
  };
}
