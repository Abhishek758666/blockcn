import { Extension, type AnyExtension } from "@tiptap/core";
import { BlockcnExport, type ExportRegistryData } from "../../lib/export/registry";
import StarterKit, { type StarterKitOptions } from "@tiptap/starter-kit";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";

// Markdown has no syntax for these; inline HTML keeps them (and Markdown import reads it back).
const SubscriptMarkdown = Subscript.extend({
  renderMarkdown(node, helpers) {
    return `<sub>${helpers.renderChildren(node)}</sub>`;
  },
});
const SuperscriptMarkdown = Superscript.extend({
  renderMarkdown(node, helpers) {
    return `<sup>${helpers.renderChildren(node)}</sup>`;
  },
});
import TaskList from "@tiptap/extension-task-list";
import { createTaskItem } from "./taskCheckbox";
import Placeholder from "@tiptap/extension-placeholder";
import { NodeRange } from "@tiptap/extension-node-range";
import { extraHeadingTurnInto } from "../commands/blockCommands";
import { SlashCommand } from "../slash/SlashCommand";
import type { SlashMenuRenderer } from "../slash/slashView";
import { withHeadingLevels } from "../slash/items";
import { EditorLock } from "../lock/EditorLock";
import { UrlSafety } from "./urlSafety";
import { LinkOpen } from "./linkOpen";
import { I18n, getMessages } from "../i18n/I18n";
import type { PartialMessages } from "../i18n/messages";
import { OutlineRoleExtension } from "../outline/OutlineRole";
import { BlockId } from "./blockId";
import { BlockApiExtension } from "../blocks/extension";
import { BlockDropGuard } from "../drag/blockDrop";
import { MarkdownInputUndo } from "../input/markdownInput";
import {
  CORE_SLASH_CATEGORIES,
  mergeSlashCategories,
  type SlashCategory,
} from "../slash/items";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { ClipboardHtml } from "../paste/htmlPaste";
import { MarkdownPaste, type MarkdownPasteMode } from "../paste/markdownPaste";
import { MultiBlockSelection } from "../selection/multiBlock";
import { EditorCommands } from "../commands/editorCommands";
import { resolveShortcuts, type ResolvedShortcuts, type ShortcutsOption } from "../commands/shortcuts";
import { BlockcnHooks, type BlockcnHookOptions } from "../hooks/blockHooks";
import {
  ContentSchema,
  SchemaDocument,
  UnknownBlock,
  UnknownInline,
  type ContentErrorInfo,
  type DocumentMigration,
} from "./contentSchema";
import { Callout } from "./callout";
import { codeBlockExtension } from "./codeBlock";
import { ToggleBlock } from "./toggleBlock";
import { resolveCore, type CoreOptions, type ResolvedCore } from "./coreOptions";
import { starterKitOptions } from "./starterKitConfig";
import { BlockError, type BlockErrorHandler } from "../view/blockError";
import { FindReplace } from "../find/findExtension";
import { DocumentStatsExtension, parseLimit } from "../stats/documentStatsExtension";

export type { CoreOptions } from "./coreOptions";
export type { StarterKitOptions } from "@tiptap/starter-kit";

/**
 * The core block-based document schema, expressed as a flat list of Tiptap
 * extensions. This file has zero React/DOM UI in it (aside from the node
 * views it wires up) so it can be unit-tested headlessly — see
 * editor-core/README.md.
 *
 * Paragraphs, headings, lists, to-dos, quotes, callouts, toggles, the
 * syntax-highlighted code block and a divider live here. Pass `core` to
 * leave any of them out or to set heading levels (1–6). Math, columns,
 * mentions and the table of contents are optional addons.
 *
 * DragHandle (React) registers its own plugin at runtime; NodeRange is
 * required so dragged block ranges can be selected/moved.
 */

function when<T>(enabled: boolean, extension: T): T[] {
  return enabled ? [extension] : [];
}

/** Registers Turn into entries for heading levels the static list does not include (4–6). */
const HeadingMenu = Extension.create<{ levels: number[] }>({
  name: "headingMenu",
  addOptions() {
    return { levels: [] };
  },
  onCreate() {
    const items = extraHeadingTurnInto(this.options.levels);
    if (items.length) this.editor.commands.registerTurnInto?.(items);
  },
});

function coreExtensions({
  history = true,
  messages,
  markdownPaste = "auto",
  migrations = {},
  onContentError,
  onBlockError,
  core,
  starterKit,
  shortcuts = resolveShortcuts(),
  hooks,
  blockViews,
}: {
  history?: boolean;
  messages?: PartialMessages;
  markdownPaste?: MarkdownPasteMode;
  migrations?: Record<number, DocumentMigration>;
  onContentError?: (info: ContentErrorInfo) => void;
  onBlockError?: BlockErrorHandler;
  core?: CoreOptions;
  /** Deep-merged over the StarterKit defaults. An explicit `core` key wins. */
  starterKit?: Partial<StarterKitOptions>;
  shortcuts?: ResolvedShortcuts;
  hooks?: BlockcnHookOptions;
  blockViews?: CoreBlockViews;
} = {}) {
  const resolved = resolveCore(core);
  const menuLevels = core?.heading && resolved.heading ? resolved.heading.levels : [];
  return [
    StarterKit.configure(
      starterKitOptions({ history, core, resolved, starterKit }),
    ),
    SchemaDocument,
    UnknownBlock,
    UnknownInline,
    ContentSchema.configure({ migrations, onContentError }),
    BlockError.configure({ onBlockError }),
    ...when(resolved.codeBlock, blockViews?.codeBlock ?? codeBlockExtension),
    ...when(resolved.callout, blockViews?.callout ?? Callout),
    ...when(resolved.toggle, blockViews?.toggle ?? ToggleBlock),
    ...when(resolved.subscript, SubscriptMarkdown),
    ...when(resolved.superscript, SuperscriptMarkdown),
    EditorCommands.configure({ shortcuts }),
    BlockcnHooks.configure(hooks ?? {}),
    ...when(menuLevels.some((level) => level >= 4), HeadingMenu.configure({ levels: menuLevels })),
    // Before EditorLock so Mod-F still opens find while the editor is locked.
    ...when(resolved.findReplace, FindReplace.configure({ shortcuts })),
    ...(resolved.documentStats
      ? [DocumentStatsExtension.configure({ limit: parseLimit(resolved.documentStats.limit) })]
      : []),
    EditorLock,
    UrlSafety,
    LinkOpen,
    I18n.configure({ messages }),
    OutlineRoleExtension,
    BlockId,
    BlockApiExtension,
    BlockDropGuard,
    MarkdownInputUndo,
    ...when(resolved.color, TextStyle),
    ...when(resolved.color, Color),
    ...(resolved.highlight ? [Highlight.configure(resolved.highlight)] : []),
    ...(resolved.textAlign
      ? [
          TextAlign.configure({
            types: resolved.textAlign.types,
            alignments: resolved.textAlign.alignments,
            // start/end follow the reading direction; no alignment inherits it.
            defaultAlignment: null,
          }),
        ]
      : []),
    MarkdownPaste.configure({ mode: markdownPaste }),
    ClipboardHtml,
    NodeRange,
    MultiBlockSelection.configure({ shortcuts }),
    ...(resolved.taskList
      ? [TaskList, createTaskItem(resolved.taskList.nested)]
      : []),
    Placeholder.configure({
      placeholder: ({ editor, node }) => {
        const messages = getMessages(editor).placeholder;
        return node.type.name === "heading" ? messages.heading : messages.paragraph;
      },
    }),
  ];
}

/** React (or other) node views that replace the schema defaults. */
export interface CoreBlockViews {
  codeBlock?: AnyExtension;
  callout?: AnyExtension;
  toggle?: AnyExtension;
}

/** Heading levels to add to the slash menu. Only when `core.heading` was set, so the default menu stays H1–H3. */
function slashHeadingLevels(core: CoreOptions | undefined, resolved: ResolvedCore): number[] {
  if (!core?.heading || resolved.heading === false) return [];
  return resolved.heading.levels.filter((level) => level >= 4);
}

/** Core extensions with only the basic slash category — no addons composed in. */
export const editorExtensions = [
  BlockcnExport,
  ...coreExtensions(),
  SlashCommand.configure({ categories: CORE_SLASH_CATEGORIES }),
];

/**
 * Composable factory: pass each installed addon's `SlashCategory` (e.g.
 * `MEDIA_SLASH_CATEGORY`) so the slash menu shows their items alongside the
 * core "Basic" category. Spread the addon's own `*Extensions` array
 * alongside this one to register the underlying nodes/marks.
 */
export function createEditorExtensions({
  slashCategories = [],
  history = true,
  messages,
  markdownPaste = "auto",
  migrations = {},
  onContentError,
  onBlockError,
  core,
  starterKit,
  exportRegistry,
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
}: {
  slashCategories?: SlashCategory[];
  /** Set to `false` when using the collaboration addon, which brings its own Yjs-aware undo/redo. */
  history?: boolean;
  /** Initial messages, for editors rendered without `<Editor.Root messages>`. */
  messages?: PartialMessages;
  /**
   * `"auto"` converts a closed fence, a GFM table, or three different Markdown
   * signals, and asks before converting anything weaker. `"prompt"` always
   * asks. `"off"` pastes Markdown as plain text.
   */
  markdownPaste?: MarkdownPasteMode;
  /**
   * Applied in order on load, before validation. The key is the source
   * `schemaVersion`. A document with no version is treated as version 1.
   */
  migrations?: Record<number, DocumentMigration>;
  /** Called when the document is still invalid after migrations and wrapping. */
  onContentError?: (info: ContentErrorInfo) => void;
  /** Called when a React node view throws. The node stays in the document. */
  onBlockError?: BlockErrorHandler;
  /**
   * Leave a core block out (`false`), configure it, or omit it for the default.
   * A document that still uses a removed block loads as an unsupported block.
   * Where `core` and `starterKit` set the same key, `core` wins.
   */
  core?: CoreOptions;
  /**
   * Deep-merged over the StarterKit defaults (link, drop cursor, strike, and
   * the rest). `document` and `codeBlock` stay off. `history: false` still
   * removes undo.
   */
  starterKit?: Partial<StarterKitOptions>;
  /** Serializers and drawing collector for this editor. Add-on bundles also merge into it. */
  exportRegistry?: ExportRegistryData;
  /**
   * Rebind or disable a command. `false` removes that key. Bold, italic, and
   * underline update toolbar tooltips; StarterKit still handles those keys.
   */
  shortcuts?: ShortcutsOption;
  onBlockInsert?: BlockcnHookOptions["onBlockInsert"];
  onBlockDelete?: BlockcnHookOptions["onBlockDelete"];
  onBlockMove?: BlockcnHookOptions["onBlockMove"];
  onPaste?: BlockcnHookOptions["onPaste"];
  transformPastedContent?: BlockcnHookOptions["transformPastedContent"];
  onDrop?: BlockcnHookOptions["onDrop"];
  onSlashSelect?: BlockcnHookOptions["onSlashSelect"];
  /** Emit block insert, delete, and move events for y-sync transactions too. */
  includeRemote?: boolean;
  /** Slash popup. Omitted, the core uses its DOM menu. */
  slashRender?: SlashMenuRenderer;
  /** Node views for code, callout, and toggle. Omitted, those blocks use their schema HTML. */
  blockViews?: CoreBlockViews;
} = {}) {
  const resolved = resolveCore(core);
  const resolvedShortcuts = resolveShortcuts(shortcuts);
  return [
    BlockcnExport.configure({
      serializers: exportRegistry?.serializers ?? {},
      collectDrawings: exportRegistry?.collectDrawings,
    }),
    ...coreExtensions({
      history,
      messages,
      markdownPaste,
      migrations,
      onContentError,
      onBlockError,
      core,
      starterKit,
      shortcuts: resolvedShortcuts,
      hooks: {
        onBlockInsert,
        onBlockDelete,
        onBlockMove,
        onPaste,
        transformPastedContent,
        onDrop,
        onSlashSelect,
        includeRemote,
      },
      blockViews,
    }),
    SlashCommand.configure({
      categories: mergeSlashCategories([
        withHeadingLevels(CORE_SLASH_CATEGORIES, slashHeadingLevels(core, resolved)),
        slashCategories,
      ]),
      renderMenu: slashRender,
    }),
  ];
}
