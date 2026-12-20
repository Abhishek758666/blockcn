import type { Extensions } from "@tiptap/core";
import type { SlashCategory } from "./slash/items";
import { createEditorExtensions } from "./schema/extensions";
import type { ContentErrorInfo, DocumentMigration } from "./schema/contentSchema";
import type { PartialMessages } from "./i18n/messages";
import type { MarkdownPasteMode } from "./paste/markdownPaste";
import type { CoreOptions } from "./schema/coreOptions";
import type { ShortcutsOption } from "./commands/shortcuts";
import type { BlockcnHookOptions } from "./hooks/blockHooks";
import type { BlockErrorHandler } from "./view/blockError";
import type { CoreBlockViews } from "./schema/extensions";
import type { SlashMenuRenderer } from "./slash/slashView";
import type { StarterKitOptions } from "@tiptap/starter-kit";
import {
  mergeExportRegistries,
  type DrawingCollector,
  type ExportDocPreparer,
  type ExportRegistryData,
  type SerializerMap,
} from "../lib/export/registry";

/**
 * One install of an add-on: schema, slash entries, chrome, and its serializers.
 * `defineAddon` only stores them. `createBlockcnEditor` installs them on that editor.
 */
export interface BlockcnAddon<Chrome = unknown> {
  id: string;
  extensions: Extensions;
  slash?: SlashCategory;
  chrome?: Chrome;
  serializers?: SerializerMap;
  collectDrawings?: DrawingCollector;
  prepareExport?: ExportDocPreparer;
}

export interface DefineAddonConfig<Chrome = unknown> {
  id: string;
  extensions: Extensions;
  slash?: SlashCategory;
  chrome?: Chrome;
  /** HTML for this add-on's nodes. Stored on the add-on; not registered globally. */
  serializers?: SerializerMap;
  /** Drawing export for this add-on. The Excalidraw add-on supplies one. */
  collectDrawings?: DrawingCollector;
  /** Rewrites the document before HTML, Markdown, or a custom format serializes it. */
  prepareExport?: ExportDocPreparer;
}

export function defineAddon<Chrome = unknown>(config: DefineAddonConfig<Chrome>): BlockcnAddon<Chrome> {
  return {
    id: config.id,
    extensions: config.extensions,
    slash: config.slash,
    chrome: config.chrome,
    serializers: config.serializers,
    collectDrawings: config.collectDrawings,
    ...(config.prepareExport ? { prepareExport: config.prepareExport } : {}),
  };
}

export interface CreateBlockcnEditorOptions<Chrome = unknown> {
  /**
   * Extra add-ons. The default preset (core blocks, lists, code, table, toggle)
   * is always included unless `preset` is `"core"`. An id passed here replaces
   * the preset's copy.
   */
  addons?: readonly BlockcnAddon<Chrome>[];
  /** `"default"` adds the table add-on. `"core"` is lists, code, and toggle only. */
  preset?: "default" | "core";
  /** Table add-on used by the default preset. Tests and the React preset pass the real one. */
  table?: BlockcnAddon<Chrome>;
  history?: boolean;
  messages?: PartialMessages;
  markdownPaste?: MarkdownPasteMode;
  migrations?: Record<number, DocumentMigration>;
  onContentError?: (info: ContentErrorInfo) => void;
  onBlockError?: BlockErrorHandler;
  /** Same `core` option as `createEditorExtensions`. Wins over `starterKit` on shared keys. */
  core?: CoreOptions;
  /** Same `starterKit` option as `createEditorExtensions`. */
  starterKit?: Partial<StarterKitOptions>;
  /** Same `shortcuts` option as `createEditorExtensions`. */
  shortcuts?: ShortcutsOption;
  onBlockInsert?: BlockcnHookOptions["onBlockInsert"];
  onBlockDelete?: BlockcnHookOptions["onBlockDelete"];
  onBlockMove?: BlockcnHookOptions["onBlockMove"];
  onPaste?: BlockcnHookOptions["onPaste"];
  transformPastedContent?: BlockcnHookOptions["transformPastedContent"];
  onDrop?: BlockcnHookOptions["onDrop"];
  onSlashSelect?: BlockcnHookOptions["onSlashSelect"];
  includeRemote?: boolean;
  /** Slash popup. The React preset passes its menu. Omitted, the core uses its DOM menu. */
  slashRender?: SlashMenuRenderer;
  /** Node views for code, callout, and toggle. The React preset passes its views. */
  blockViews?: CoreBlockViews;
  /** Wraps each add-on's chrome with its id. The React preset gives each one a `key`, so `{kit.chrome}` renders as a list without a warning. */
  keyChrome?: (chrome: Chrome, id: string) => Chrome;
}

export interface BlockcnEditor<Chrome = unknown> {
  extensions: Extensions;
  slashCategories: SlashCategory[];
  chrome: Chrome[];
  /** Serializers and drawing collector installed on this editor. */
  registry: ExportRegistryData;
}

/**
 * Core schema plus the add-ons you list. Each add-on contributes its
 * extensions, slash category, and chrome together.
 */
export function createBlockcnEditor<Chrome = unknown>({
  addons = [],
  preset = "default",
  table,
  history,
  messages,
  markdownPaste,
  migrations,
  onContentError,
  onBlockError,
  core,
  starterKit,
  shortcuts,
  onBlockInsert,
  onBlockDelete,
  onBlockMove,
  onPaste,
  transformPastedContent,
  onDrop,
  onSlashSelect,
  includeRemote,
  slashRender,
  blockViews,
  keyChrome,
}: CreateBlockcnEditorOptions<Chrome> = {}): BlockcnEditor<Chrome> {
  const defaults = preset === "default" && table ? [table] : [];
  const byId = new Map<string, BlockcnAddon<Chrome>>();
  for (const addon of [...defaults, ...addons]) byId.set(addon.id, addon);
  const installed = [...byId.values()];
  const slashCategories = installed.flatMap((addon) => (addon.slash ? [addon.slash] : []));
  const registry = mergeExportRegistries(installed);
  return {
    extensions: [
      ...createEditorExtensions({
        slashCategories,
        history,
        messages,
        markdownPaste,
        migrations,
        onContentError,
        onBlockError,
        core,
        starterKit,
        shortcuts,
        onBlockInsert,
        onBlockDelete,
        onBlockMove,
        onPaste,
        transformPastedContent,
        onDrop,
        onSlashSelect,
        includeRemote,
        slashRender,
        blockViews,
        exportRegistry: registry,
      }),
      ...installed.flatMap((addon) => addon.extensions),
    ],
    slashCategories,
    chrome: installed.flatMap((addon) =>
      addon.chrome === undefined ? [] : [keyChrome ? keyChrome(addon.chrome, addon.id) : addon.chrome],
    ),
    registry,
  };
}
