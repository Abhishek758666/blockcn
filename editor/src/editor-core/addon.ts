import type { Extensions } from "@tiptap/core";
import type { SlashCategory } from "./slash/items";
import { createEditorExtensions } from "./schema/extensions";
import type { ContentErrorInfo, DocumentMigration } from "./schema/contentSchema";
import type { PartialMessages } from "./i18n/messages";
import type { MarkdownPasteMode } from "./paste/markdownPaste";
import type { CoreOptions } from "./schema/coreOptions";
import type { StarterKitOptions } from "@tiptap/starter-kit";

/**
 * One install of an add-on: schema, slash entries, chrome, and its serializer.
 * `defineAddon` runs `serializer` immediately, so the three pieces cannot drift.
 */
export interface BlockcnAddon<Chrome = unknown> {
  id: string;
  extensions: Extensions;
  slash?: SlashCategory;
  chrome?: Chrome;
}

export interface DefineAddonConfig<Chrome = unknown> {
  id: string;
  extensions: Extensions;
  slash?: SlashCategory;
  chrome?: Chrome;
  /** Registers HTML/Markdown for this add-on's nodes. Called as the add-on is defined. */
  serializer?: () => void;
}

export function defineAddon<Chrome = unknown>(config: DefineAddonConfig<Chrome>): BlockcnAddon<Chrome> {
  config.serializer?.();
  return {
    id: config.id,
    extensions: config.extensions,
    slash: config.slash,
    chrome: config.chrome,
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
  /** Same `core` option as `createEditorExtensions`. Wins over `starterKit` on shared keys. */
  core?: CoreOptions;
  /** Same `starterKit` option as `createEditorExtensions`. */
  starterKit?: Partial<StarterKitOptions>;
}

export interface BlockcnEditor<Chrome = unknown> {
  extensions: Extensions;
  slashCategories: SlashCategory[];
  chrome: Chrome[];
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
  core,
  starterKit,
}: CreateBlockcnEditorOptions<Chrome> = {}): BlockcnEditor<Chrome> {
  const defaults = preset === "default" && table ? [table] : [];
  const byId = new Map<string, BlockcnAddon<Chrome>>();
  for (const addon of [...defaults, ...addons]) byId.set(addon.id, addon);
  const installed = [...byId.values()];
  const slashCategories = installed.flatMap((addon) => (addon.slash ? [addon.slash] : []));
  return {
    extensions: [
      ...createEditorExtensions({
        slashCategories,
        history,
        messages,
        markdownPaste,
        migrations,
        onContentError,
        core,
        starterKit,
      }),
      ...installed.flatMap((addon) => addon.extensions),
    ],
    slashCategories,
    chrome: installed.flatMap((addon) => (addon.chrome === undefined ? [] : [addon.chrome])),
  };
}
