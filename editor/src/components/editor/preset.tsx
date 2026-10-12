import { createElement, type ReactNode } from "react";
import { AskAI as AskAIExtension } from "../../editor-core/ai/AskAIExtension";
import {
  createBlockcnEditor as assembleEditor,
  defineAddon,
  type BlockcnAddon,
  type CreateBlockcnEditorOptions,
} from "../../editor-core/addon";
import { columnsExtensions, COLUMNS_SLASH_CATEGORY } from "./addons/columns";
import { mathExtensions, MATH_SLASH_CATEGORY } from "./addons/math";
import { mentionExtensions, MENTION_SLASH_CATEGORY } from "./addons/mentions";
import { tocExtensions, TOC_SLASH_CATEGORY } from "./addons/toc";
import { AskAI } from "./ai/AskAI";
import { AI_SLASH_CATEGORY } from "./ai/aiSlashItems";
import { excalidrawExtensions } from "./excalidrawExtensions";
import { EXCALIDRAW_SLASH_CATEGORY } from "./excalidrawSlashItems";
import { createMediaExtensions, type MediaExtensionsOptions } from "./mediaExtensions";
import { MEDIA_SLASH_CATEGORY } from "./mediaSlashItems";
import { MediaToolbars } from "./MediaToolbars";
import { tableExtensions } from "./tableExtensions";
import { TABLE_SLASH_CATEGORY } from "./tableSlashItems";
import { TableToolbar } from "./TableToolbar";
import {
  createUploadFile,
  DEFAULT_UPLOAD_ACCEPT,
  DEFAULT_UPLOAD_MAX_SIZE,
} from "../../lib/mediaUpload";

export { defineAddon, type BlockcnAddon };

/** Core blocks, lists, code, and toggle, plus table, plus any add-ons you pass. */
export function createBlockcnEditor(
  options: Omit<CreateBlockcnEditorOptions<ReactNode>, "table"> = {},
) {
  return assembleEditor<ReactNode>({
    ...options,
    table: options.preset === "core" ? undefined : table(),
  });
}

function addon(config: Parameters<typeof defineAddon<ReactNode>>[0]) {
  return defineAddon<ReactNode>(config);
}

export function table(): BlockcnAddon<ReactNode> {
  return addon({
    id: "table",
    extensions: tableExtensions,
    slash: TABLE_SLASH_CATEGORY,
    chrome: createElement(TableToolbar),
  });
}

export function media(options?: MediaExtensionsOptions): BlockcnAddon<ReactNode> {
  return addon({
    id: "media",
    extensions: createMediaExtensions(options),
    slash: MEDIA_SLASH_CATEGORY,
    chrome: createElement(MediaToolbars),
  });
}

export function excalidraw(): BlockcnAddon<ReactNode> {
  return addon({
    id: "excalidraw",
    extensions: excalidrawExtensions,
    slash: EXCALIDRAW_SLASH_CATEGORY,
  });
}

export function ai(options?: { endpoint?: string }): BlockcnAddon<ReactNode> {
  return addon({
    id: "ai",
    extensions: [AskAIExtension],
    slash: AI_SLASH_CATEGORY,
    chrome: createElement(AskAI, { endpoint: options?.endpoint }),
  });
}

export function columns(): BlockcnAddon<ReactNode> {
  return addon({ id: "columns", extensions: columnsExtensions, slash: COLUMNS_SLASH_CATEGORY });
}

export function math(): BlockcnAddon<ReactNode> {
  return addon({ id: "math", extensions: mathExtensions, slash: MATH_SLASH_CATEGORY });
}

export function mentions(): BlockcnAddon<ReactNode> {
  return addon({ id: "mentions", extensions: mentionExtensions, slash: MENTION_SLASH_CATEGORY });
}

export function toc(): BlockcnAddon<ReactNode> {
  return addon({ id: "toc", extensions: tocExtensions, slash: TOC_SLASH_CATEGORY });
}

// Vite injects these on the demo. Next's ImportMetaEnv has no index signature,
// so the shared entry reads them without naming Vite-only keys.
function viteEnv(key: string): string | undefined {
  const value = (import.meta.env as unknown as Record<string, unknown>)[key];
  return typeof value === "string" ? value : undefined;
}

const UPLOAD_URL = viteEnv("VITE_UPLOAD_URL");
const UPLOAD_TOKEN = viteEnv("VITE_UPLOAD_TOKEN");

/** The demo's opt-in add-ons. Table comes from the default preset. Collaboration stays out. */
export function demoAddons(): BlockcnAddon<ReactNode>[] {
  return [
    media({
      // The example server's limits, even when files stay as object URLs.
      // Otherwise the demo (and its tests) only refuse files when VITE_UPLOAD_URL is set.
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
    mentions(),
    toc(),
  ];
}

