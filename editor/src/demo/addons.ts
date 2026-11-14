import type { ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import {
  ai,
  columns,
  comments,
  excalidraw,
  versions,
  suggestions,
  math,
  media,
  mentions,
  toc,
  type BlockcnAddon,
} from "@/components/editor/preset";
import {
  createUploadFile,
  DEFAULT_UPLOAD_ACCEPT,
  DEFAULT_UPLOAD_MAX_SIZE,
} from "@/lib/mediaUpload";
import { demoFetchMentions } from "@/demo/mentions";
import { DEFAULT_VERSION_INTERVAL_MS } from "@/components/editor/versions/versions";
import { createMemoryVersionStore } from "@/components/editor/versions/versionStore";

function demoVersionInterval(): number {
  if (typeof window === "undefined") return DEFAULT_VERSION_INTERVAL_MS;
  const raw = new URLSearchParams(window.location.search).get("historyMs");
  const ms = Number(raw);
  if (!raw || !Number.isFinite(ms)) return DEFAULT_VERSION_INTERVAL_MS;
  return Math.min(Math.max(ms, 50), DEFAULT_VERSION_INTERVAL_MS);
}

function viteEnv(key: string): string | undefined {
  const value = (import.meta.env as unknown as Record<string, unknown>)[key];
  return typeof value === "string" ? value : undefined;
}

const UPLOAD_URL = viteEnv("VITE_UPLOAD_URL");
const UPLOAD_TOKEN = viteEnv("VITE_UPLOAD_TOKEN");

/** The collaboration caret's name and colour in a room, else a local "You". */
export function demoCommentUser(editor: Editor) {
  const caret = editor.extensionManager.extensions.find((extension) => extension.name === "collaborationCaret");
  const user = (caret?.options as { user?: { name?: string; color?: string } } | undefined)?.user;
  if (user?.name) return { id: `${user.name}-${user.color ?? ""}`, name: user.name, color: user.color };
  return { id: "local-user", name: "You" };
}

/** The demo's opt-in add-ons. Table comes from the default preset. Collaboration stays out. */
export function demoAddons(enabled?: ReadonlySet<string>): BlockcnAddon<ReactNode>[] {
  const all: BlockcnAddon<ReactNode>[] = [
    media({
      accept: DEFAULT_UPLOAD_ACCEPT,
      maxSize: DEFAULT_UPLOAD_MAX_SIZE,
      uploadFile: UPLOAD_URL
        ? createUploadFile({
            endpoint: UPLOAD_URL,
            getHeaders: (): Record<string, string> =>
              UPLOAD_TOKEN ? { Authorization: `Bearer ${UPLOAD_TOKEN}` } : {},
          })
        : undefined,
    }),
    excalidraw(),
    ai({ endpoint: viteEnv("VITE_AI_URL") }),
    columns(),
    math(),
    mentions({ fetchMentions: demoFetchMentions }),
    toc(),
    // EditorPage renders CommentsLayer outside Editor.Chrome so read-only viewers can open threads.
    comments({ getCurrentUser: demoCommentUser, chrome: false }),
    versions({
      storage: createMemoryVersionStore(),
      getCurrentUser: demoCommentUser,
      intervalMs: demoVersionInterval(),
      chrome: false,
    }),
    suggestions({ getCurrentUser: demoCommentUser, chrome: false }),
  ];
  return enabled ? all.filter((addon) => enabled.has(addon.id)) : all;
}
