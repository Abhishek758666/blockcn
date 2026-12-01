import type { Editor, JSONContent } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import type { Transaction } from "@tiptap/pm/state";
import { NOT_AN_EDIT_META } from "../../../editor-core/changeMeta";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";
import { diffDocuments } from "./versionDiff";
import { captureVersionData, collaborationAwareness, collaborationExtension, versionToJSON } from "./versionSnapshot";
import {
  DEFAULT_VERSION_INTERVAL_MS,
  type DiffPart,
  type VersionAuthor,
  type VersionMeta,
  type VersionRecord,
  type VersionStorage,
} from "./versionTypes";

const REMOTE_SYNC_META = "y-sync$";

/** Ends the current Yjs undo capture so the next edit is a separate undo. */
function stopYjsCapture(editor: Editor) {
  for (const plugin of editor.state.plugins) {
    const state = plugin.getState(editor.state) as { undoManager?: { stopCapturing?: () => void } } | undefined;
    state?.undoManager?.stopCapturing?.();
  }
}

export interface VersionsOptions {
  /** Where versions are stored. A function is called once, with this editor. */
  storage: VersionStorage | ((editor: Editor) => VersionStorage);
  /** How often a changed document is snapshotted. `0` turns the timer off. Default 5 minutes. */
  intervalMs?: number;
  /** Drop the oldest versions past this count. Named versions are kept until nothing else can go. */
  maxVersions?: number;
  /** The person using this editor. Recorded on snapshots they save. */
  getCurrentUser: (editor: Editor) => VersionAuthor | null;
  /** Save the document once when the editor is created. Default true. */
  snapshotOnCreate?: boolean;
}

export interface VersionsHandle {
  readonly options: VersionsOptions;
  subscribe(listener: () => void): () => void;
  getMetas(): VersionMeta[];
  getError(): string | null;
  start(): void;
  stop(): void;
  note(transactions: readonly Transaction[]): void;
  save(name?: string): Promise<VersionMeta | null>;
  restore(id: string): Promise<boolean>;
  rename(id: string, name: string): Promise<boolean>;
  remove(id: string): Promise<boolean>;
  read(id: string): Promise<JSONContent | null>;
  diff(fromId: string, toId: string | null): Promise<DiffPart[] | null>;
}

function newId(): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  return `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function resolveStorage(editor: Editor, storage: VersionsOptions["storage"]): VersionStorage {
  return typeof storage === "function" ? storage(editor) : storage;
}

/**
 * Hocuspocus emits `{ state }`, y-websocket emits `true`, and y-webrtc emits
 * `{ synced }`. Anything else is not the initial sync.
 */
export function syncedEvent(payload: unknown): boolean {
  if (payload === true) return true;
  if (!payload || typeof payload !== "object") return false;
  const record = payload as { state?: unknown; synced?: unknown };
  return record.state === true || record.synced === true;
}

/** Only the lowest editable client snapshots on the timer. Everyone can save by hand. */
function isAutoLeader(editor: Editor): boolean {
  const awareness = collaborationAwareness(editor);
  const eligible = editor.isEditable && !isEditorLocked(editor.state);
  if (!awareness?.getStates) return eligible;
  try {
    awareness.setLocalStateField?.("blockcnVersions", { eligible });
  } catch {
    return eligible;
  }
  let best: number | null = null;
  for (const [id, state] of awareness.getStates()) {
    if (!state?.blockcnVersions?.eligible) continue;
    best = best === null || id < best ? id : best;
  }
  if (best === null) return eligible;
  return awareness.clientID === best;
}

export function createVersionsHandle(editor: Editor, options: VersionsOptions): VersionsHandle {
  const storage = resolveStorage(editor, options.storage);
  const listeners = new Set<() => void>();
  let metas: VersionMeta[] = [];
  let error: string | null = null;
  let dirty = true;
  let generation = 0;
  let baseline: string | null = null;
  let saving = false;
  let stopped = false;
  let initialTimer = 0;
  let cancelInitial = () => {};
  let timer = 0;
  const authors = new Map<string, VersionAuthor>();

  function emit() {
    for (const listener of listeners) listener();
  }

  function fail(cause: unknown) {
    error = cause instanceof Error ? cause.message : "Couldn't save this version.";
    emit();
  }

  async function refresh() {
    const next = await storage.list();
    const same =
      next.length === metas.length &&
      next.every((item, index) => item.id === metas[index]?.id && item.name === metas[index]?.name && item.createdAt === metas[index]?.createdAt);
    if (same) return;
    metas = next;
    emit();
  }

  async function trim() {
    const max = options.maxVersions;
    if (!max || max < 1) return;
    const all = await storage.list();
    const oldest = [...all].sort((a, b) => a.createdAt - b.createdAt);
    let extra = oldest.length - max;
    const unnamed = oldest.filter((version) => !version.name);
    const named = oldest.filter((version) => version.name);
    for (const version of [...unnamed, ...named]) {
      if (extra <= 0) break;
      await storage.delete(version.id);
      extra -= 1;
    }
  }

  function authorsNow(): VersionAuthor[] {
    if (authors.size === 0) {
      const current = options.getCurrentUser(editor);
      if (current) authors.set(current.id, current);
    }
    return [...authors.values()];
  }

  /**
   * The first automatic save of an unchanged document would store a second copy
   * of the newest snapshot, because `baseline` starts empty. When that snapshot
   * is this document, remember its fingerprint and let the save skip.
   */
  async function adoptMatchingBaseline() {
    try {
      if (baseline !== null || editor.isDestroyed || stopped) return;
      const list = await storage.list();
      if (list.length === 0 || editor.isDestroyed || stopped) return;
      const latest = [...list].sort((a, b) => b.createdAt - a.createdAt)[0];
      if (!latest) return;
      const record = await storage.get(latest.id);
      if (!record || editor.isDestroyed || stopped) return;
      const before = JSON.stringify(editor.getJSON());
      const captured = await captureVersionData(editor);
      if (editor.isDestroyed || stopped) return;
      const after = JSON.stringify(editor.getJSON());
      if (before !== after) return;
      if (captured.kind === record.kind && captured.data === record.data) baseline = after;
    } catch {
      // A failed read still lets this open store a snapshot.
    }
  }

  async function saveNow(manual: boolean, name?: string): Promise<VersionMeta | null> {
    if (saving || editor.isDestroyed || stopped) return null;
    if (manual && (!editor.isEditable || isEditorLocked(editor.state))) return null;
    saving = true;
    const seen = generation;
    try {
      if (!manual && baseline === null) await adoptMatchingBaseline();
      if (editor.isDestroyed || stopped) return null;
      const json = editor.getJSON();
      const fingerprint = JSON.stringify(json);
      if (!manual && fingerprint === baseline) {
        dirty = generation === seen ? false : dirty;
        return null;
      }
      const captured = await captureVersionData(editor);
      if (editor.isDestroyed || stopped) return null;
      const version: VersionRecord = {
        id: newId(),
        createdAt: Date.now(),
        authors: authorsNow(),
        name: name?.trim() || null,
        kind: captured.kind,
        data: captured.data,
      };
      await storage.save(version);
      await trim();
      baseline = fingerprint;
      if (generation === seen) {
        dirty = false;
        authors.clear();
      }
      error = null;
      await refresh();
      return {
        id: version.id,
        createdAt: version.createdAt,
        authors: version.authors,
        name: version.name,
        kind: version.kind,
      };
    } catch (cause) {
      fail(cause);
      return null;
    } finally {
      saving = false;
    }
  }

  async function load(id: string, restore: boolean): Promise<VersionRecord | null> {
    if (restore && storage.checkout) return storage.checkout(id);
    return storage.get(id);
  }

  return {
    options,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getMetas: () => metas,
    getError: () => error,
    start() {
      void refresh().catch(fail);
      if (options.snapshotOnCreate !== false) {
        const take = () => {
          if (!isAutoLeader(editor)) return;
          void saveNow(false).catch(fail);
        };
        const provider = collaborationExtension(editor)?.options.provider as
          | {
              isSynced?: boolean;
              synced?: boolean;
              on?: (event: string, listener: (payload: unknown) => void) => void;
              off?: (event: string, listener: (payload: unknown) => void) => void;
            }
          | null
          | undefined;
        if (provider?.on && !provider.isSynced && !provider.synced) {
          const onSynced = (payload: unknown) => {
            if (!syncedEvent(payload)) return;
            provider.off?.("synced", onSynced);
            take();
          };
          provider.on("synced", onSynced);
          cancelInitial = () => provider.off?.("synced", onSynced);
        } else {
          initialTimer = window.setTimeout(take, 0);
          cancelInitial = () => window.clearTimeout(initialTimer);
        }
      }
      const interval = options.intervalMs ?? DEFAULT_VERSION_INTERVAL_MS;
      if (interval > 0) {
        timer = window.setInterval(() => {
          if (!isAutoLeader(editor)) {
            void refresh().catch(fail);
            return;
          }
          if (!dirty) return;
          void saveNow(false).catch(fail);
        }, interval);
      }
    },
    stop() {
      stopped = true;
      cancelInitial();
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
      listeners.clear();
    },
    note(transactions) {
      if (stopped || !transactions.some((transaction) => transaction.docChanged)) return;
      if (transactions.some((transaction) => transaction.getMeta(NOT_AN_EDIT_META))) return;
      dirty = true;
      generation += 1;
      if (transactions.some((transaction) => transaction.getMeta(REMOTE_SYNC_META))) return;
      const user = options.getCurrentUser(editor);
      if (user) authors.set(user.id, user);
    },
    save: (name) => saveNow(true, name),
    async restore(id) {
      if (!editor.isEditable || isEditorLocked(editor.state) || editor.isDestroyed) return false;
      try {
        const record = await load(id, true);
        if (!record || editor.isDestroyed) return false;
        const json = await versionToJSON(editor, record);
        if (editor.isDestroyed) return false;
        // A restore is its own undo step, even if the user just typed.
        stopYjsCapture(editor);
        const applied = editor.chain().command(({ tr }) => {
          closeHistory(tr);
          return true;
        }).setContent(json).run();
        if (!applied) return false;
        baseline = JSON.stringify(editor.getJSON());
        dirty = false;
        error = null;
        emit();
        return true;
      } catch (cause) {
        fail(cause);
        return false;
      }
    },
    async rename(id, name) {
      if (!editor.isEditable || isEditorLocked(editor.state)) return false;
      try {
        const record = await storage.get(id);
        if (!record) return false;
        await storage.save({ ...record, name: name.trim() || null });
        error = null;
        await refresh();
        emit();
        return true;
      } catch (cause) {
        fail(cause);
        return false;
      }
    },
    async remove(id) {
      if (!editor.isEditable || isEditorLocked(editor.state)) return false;
      try {
        await storage.delete(id);
        error = null;
        await refresh();
        emit();
        return true;
      } catch (cause) {
        fail(cause);
        return false;
      }
    },
    async read(id) {
      const record = await storage.get(id);
      if (!record) return null;
      return versionToJSON(editor, record);
    },
    async diff(fromId, toId) {
      const from = await this.read(fromId);
      if (!from) return null;
      const to = toId ? await this.read(toId) : editor.getJSON();
      if (!to) return null;
      return diffDocuments(from, to);
    },
  };
}
