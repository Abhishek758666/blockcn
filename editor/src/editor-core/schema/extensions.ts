import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Placeholder from "@tiptap/extension-placeholder";
import { NodeRange } from "@tiptap/extension-node-range";
import { extraHeadingTurnInto } from "../commands/blockCommands";
import { SlashCommand } from "../slash/SlashCommand";
import { withHeadingLevels } from "../slash/items";
import { EditorLock } from "../lock/EditorLock";
import { UrlSafety } from "./urlSafety";
import { I18n, getMessages } from "../i18n/I18n";
import type { PartialMessages } from "../i18n/messages";
import { OutlineRoleExtension } from "../outline/OutlineRole";
import { BlockId } from "./blockId";
import {
  CORE_SLASH_CATEGORIES,
  mergeSlashCategories,
  type SlashCategory,
} from "../slash/items";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { MarkdownPaste, type MarkdownPasteMode } from "../paste/markdownPaste";
import { MultiBlockSelection } from "../selection/multiBlock";
import { EditorCommands } from "../commands/editorCommands";
import {
  ContentSchema,
  SchemaDocument,
  UnknownBlock,
  UnknownInline,
  type ContentErrorInfo,
  type DocumentMigration,
} from "./contentSchema";
import {
  calloutExtension,
  codeBlockExtension,
  toggleExtension,
} from "../../components/editor/blocks/coreBlocks";
import { resolveCore, type CoreOptions, type ResolvedCore } from "./coreOptions";

export type { CoreOptions } from "./coreOptions";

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
  core,
}: {
  history?: boolean;
  messages?: PartialMessages;
  markdownPaste?: MarkdownPasteMode;
  migrations?: Record<number, DocumentMigration>;
  onContentError?: (info: ContentErrorInfo) => void;
  core?: CoreOptions;
} = {}) {
  const resolved = resolveCore(core);
  const listsOff = !resolved.bulletList && !resolved.orderedList;
  const menuLevels = core?.heading && resolved.heading ? resolved.heading.levels : [];
  return [
    StarterKit.configure({
      document: false,
      codeBlock: false,
      heading: resolved.heading === false ? false : { levels: resolved.heading.levels },
      link: { openOnClick: false, autolink: true },
      dropcursor: {
        color: "var(--primary)",
        width: 3,
        class: "notion-dropcursor",
      },
      ...(history ? {} : { undoRedo: false as const }),
      ...(resolved.starter.blockquote !== undefined ? { blockquote: resolved.starter.blockquote } : {}),
      ...(resolved.starter.horizontalRule !== undefined
        ? { horizontalRule: resolved.starter.horizontalRule }
        : {}),
      ...(resolved.starter.bulletList !== undefined ? { bulletList: resolved.starter.bulletList } : {}),
      ...(resolved.starter.orderedList !== undefined ? { orderedList: resolved.starter.orderedList } : {}),
      ...(listsOff ? { listItem: false as const, listKeymap: false as const } : {}),
    }),
    SchemaDocument,
    UnknownBlock,
    UnknownInline,
    ContentSchema.configure({ migrations, onContentError }),
    ...when(resolved.codeBlock, codeBlockExtension),
    ...when(resolved.callout, calloutExtension),
    ...when(resolved.toggle, toggleExtension),
    ...when(resolved.subscript, Subscript),
    ...when(resolved.superscript, Superscript),
    EditorCommands,
    ...when(menuLevels.some((level) => level >= 4), HeadingMenu.configure({ levels: menuLevels })),
    EditorLock,
    UrlSafety,
    I18n.configure({ messages }),
    OutlineRoleExtension,
    BlockId,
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
    NodeRange,
    MultiBlockSelection,
    ...(resolved.taskList ? [TaskList, TaskItem.configure({ nested: resolved.taskList.nested })] : []),
    Placeholder.configure({
      placeholder: ({ editor, node }) => {
        const messages = getMessages(editor).placeholder;
        return node.type.name === "heading" ? messages.heading : messages.paragraph;
      },
    }),
  ];
}

/** Heading levels to add to the slash menu. Only when `core.heading` was set, so the default menu stays H1–H3. */
function slashHeadingLevels(core: CoreOptions | undefined, resolved: ResolvedCore): number[] {
  if (!core?.heading || resolved.heading === false) return [];
  return resolved.heading.levels.filter((level) => level >= 4);
}

/** Core extensions with only the basic slash category — no addons composed in. */
export const editorExtensions = [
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
  core,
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
  /**
   * Leave a core block out (`false`), configure it, or omit it for the default.
   * A document that still uses a removed block loads as an unsupported block.
   */
  core?: CoreOptions;
} = {}) {
  const resolved = resolveCore(core);
  return [
    ...coreExtensions({ history, messages, markdownPaste, migrations, onContentError, core }),
    SlashCommand.configure({
      categories: mergeSlashCategories([
        withHeadingLevels(CORE_SLASH_CATEGORIES, slashHeadingLevels(core, resolved)),
        slashCategories,
      ]),
    }),
  ];
}
