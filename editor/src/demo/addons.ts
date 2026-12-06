import type { ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import type { BlockcnAddon } from "@/components/editor/preset";
import { table } from "@/components/editor/tableAddon";
import { media } from "@/components/editor/mediaAddon";
import { excalidraw } from "@/components/editor/excalidrawAddon";
import { ai } from "@/components/editor/ai/aiAddon";
import { columns } from "@/components/editor/addons/columnsAddon";
import { math } from "@/components/editor/addons/mathAddon";
import { mentions } from "@/components/editor/addons/mentionsAddon";
import { toc } from "@/components/editor/addons/tocAddon";
import { comments } from "@/components/editor/comments/commentsAddon";
import { versions } from "@/components/editor/versions/versionsAddon";
import { suggestions } from "@/components/editor/suggestions/suggestionsAddon";
import { linkPreview } from "@/components/editor/linkPreview/linkPreviewAddon";
import { pages } from "@/components/editor/pages/pagesAddon";
import {
  createUploadFile,
  DEFAULT_UPLOAD_ACCEPT,
  DEFAULT_UPLOAD_MAX_SIZE,
} from "@/lib/mediaUpload";
import { demoFetchMentions } from "@/demo/mentions";
import type { PageItem } from "@/components/editor/pages/pages";
import { DEFAULT_VERSION_INTERVAL_MS } from "@/components/editor/versions/versions";
import { createMemoryVersionStore, createServerVersionStorage } from "@/components/editor/versions/versionStore";
import { demoServerEndpoints } from "@/demo/server";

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

const SERVER = demoServerEndpoints();
const UPLOAD_URL = SERVER.upload;
const UPLOAD_TOKEN = viteEnv("VITE_UPLOAD_TOKEN");
const UNFURL_URL = SERVER.unfurl;

/** Hostname as the title, unless the example server's `GET /api/unfurl` is configured. */
async function demoFetchMetadata(url: string) {
  if (!UNFURL_URL) {
    try {
      return { title: new URL(url).hostname.replace(/^www\./, "") };
    } catch {
      return { title: url };
    }
  }
  const headers: Record<string, string> = UPLOAD_TOKEN ? { Authorization: `Bearer ${UPLOAD_TOKEN}` } : {};
  const response = await fetch(`${UNFURL_URL}?url=${encodeURIComponent(url)}`, { headers });
  if (!response.ok) throw new Error("unfurl");
  return response.json() as Promise<{ title?: string; description?: string; image?: string; favicon?: string }>;
}

/** The collaboration caret's name and colour in a room, else a local "You". */
export function demoCommentUser(editor: Editor) {
  const caret = editor.extensionManager.extensions.find((extension) => extension.name === "collaborationCaret");
  const user = (caret?.options as { user?: { name?: string; color?: string } } | undefined)?.user;
  if (user?.name) return { id: `${user.name}-${user.color ?? ""}`, name: user.name, color: user.color };
  return { id: "local-user", name: "You" };
}

/** The demo's add-ons, table first (its slash category leads). Collaboration stays out. */
export function demoAddons(
  enabled?: ReadonlySet<string>,
  session?: { room?: string; token?: string },
): BlockcnAddon<ReactNode>[] {
  const all: BlockcnAddon<ReactNode>[] = [
    table(),
    media({
      // The starter document embeds a map. google.com covers Maps embeds
      // (www.google.com/maps and maps.google.com).
      embedAllowlist: ["openstreetmap.org", "google.com"],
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
    ai({
      endpoint: SERVER.ai,
      autocomplete:
        typeof window !== "undefined" && new URLSearchParams(window.location.search).has("autocomplete"),
    }),
    columns(),
    math(),
    mentions({ fetchMentions: demoFetchMentions }),
    toc(),
    // EditorPage renders CommentsLayer outside Editor.Chrome so read-only viewers can open threads.
    comments({ getCurrentUser: demoCommentUser, chrome: false }),
    versions({
      storage:
        session?.room && SERVER.versions
          ? createServerVersionStorage({ endpoint: SERVER.versions, room: session.room, token: session.token })
          : createMemoryVersionStore(),
      getCurrentUser: demoCommentUser,
      intervalMs: demoVersionInterval(),
      chrome: false,
    }),
    suggestions({ getCurrentUser: demoCommentUser, chrome: false }),
  ];
  const selected = enabled ? all.filter((addon) => enabled.has(addon.id)) : all;
  // Always on, and not a demo-bar toggle. Page links omit the slash row so that
  // screenshot stays the same size. `[[` still opens the page list.
  return [
    ...selected,
    linkPreview({ fetchMetadata: demoFetchMetadata }),
    pages({ slash: false, fetchPages: demoFetchPages, createPage: demoCreatePage, onNavigate: demoOpenPage }),
  ];
}

const DEMO_PAGES: PageItem[] = [
  { id: "welcome", title: "Welcome", icon: "📄" },
  { id: "notes", title: "Notes", icon: "📝" },
];

function demoFetchPages(query: string): PageItem[] {
  const needle = query.trim().toLowerCase();
  return DEMO_PAGES.filter((page) => page.title.toLowerCase().includes(needle));
}

function demoCreatePage(title: string): PageItem {
  const page = { id: title.trim().toLowerCase().replace(/\s+/g, "-") || "page", title: title.trim(), icon: "📄" };
  DEMO_PAGES.push(page);
  return page;
}

function demoOpenPage(id: string) {
  if (typeof window !== "undefined") window.location.hash = `page-${id}`;
}
