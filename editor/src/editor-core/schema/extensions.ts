import StarterKit from "@tiptap/starter-kit";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Placeholder from "@tiptap/extension-placeholder";
import { NodeRange } from "@tiptap/extension-node-range";
import { SlashCommand } from "../slash/SlashCommand";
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

/**
 * The core block-based document schema, expressed as a flat list of Tiptap
 * extensions. This file has zero React/DOM UI in it (aside from the node
 * views it wires up) so it can be unit-tested headlessly — see
 * editor-core/README.md.
 *
 * Paragraphs, headings, lists, to-dos, quotes, callouts, toggles, the
 * syntax-highlighted code block and a divider live here. Math, columns,
 * mentions and the table of contents are optional addons.
 *
 * DragHandle (React) registers its own plugin at runtime; NodeRange is
 * required so dragged block ranges can be selected/moved.
 */

function coreExtensions({
  history = true,
  messages,
  markdownPaste = "auto",
  migrations = {},
  onContentError,
}: {
  history?: boolean;
  messages?: PartialMessages;
  markdownPaste?: MarkdownPasteMode;
  migrations?: Record<number, DocumentMigration>;
  onContentError?: (info: ContentErrorInfo) => void;
} = {}) {
  return [
    StarterKit.configure({
      document: false,
      codeBlock: false,
      heading: { levels: [1, 2, 3, 4] },
      link: { openOnClick: false, autolink: true },
      dropcursor: {
        color: "var(--primary)",
        width: 3,
        class: "notion-dropcursor",
      },
      ...(history ? {} : { undoRedo: false as const }),
    }),
    SchemaDocument,
    UnknownBlock,
    UnknownInline,
    ContentSchema.configure({ migrations, onContentError }),
    codeBlockExtension,
    calloutExtension,
    toggleExtension,
    Subscript,
    Superscript,
    EditorCommands,
    EditorLock,
    UrlSafety,
    I18n.configure({ messages }),
    OutlineRoleExtension,
    BlockId,
    TextStyle,
    Color,
    Highlight.configure({
      multicolor: true,
    }),
    TextAlign.configure({
      types: ["heading", "paragraph"],
      // start/end follow the reading direction; no alignment inherits it.
      alignments: ["left", "center", "right", "justify", "start", "end"],
      defaultAlignment: null,
    }),
    MarkdownPaste.configure({ mode: markdownPaste }),
    NodeRange,
    MultiBlockSelection,
    TaskList,
    TaskItem.configure({ nested: true }),
    Placeholder.configure({
      placeholder: ({ editor, node }) => {
        const messages = getMessages(editor).placeholder;
        return node.type.name === "heading" ? messages.heading : messages.paragraph;
      },
    }),
  ];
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
} = {}) {
  return [
    ...coreExtensions({ history, messages, markdownPaste, migrations, onContentError }),
    SlashCommand.configure({
      categories: mergeSlashCategories([CORE_SLASH_CATEGORIES, slashCategories]),
    }),
  ];
}
