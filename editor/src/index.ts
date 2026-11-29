/**
 * Package entry for workspace consumers (the landing app).
 * The Vite app still boots from `main.tsx`; this file is not that entry.
 * Each export has a summary and a `@category` registry item. `scripts/check-public-docs.mjs` fails without them.
 */
export {
  /** React root: frame, content, chrome, and outline. @category editor-shell */
  Editor,
} from "./components/editor/Editor";
export {
  /** Find and replace panel. `Editor.Frame` mounts it. @category editor-shell */
  FindReplacePanel,
} from "./components/editor/FindReplacePanel";
export {
  /** Menu that previews a Markdown, HTML, Word, or pasted import, then downloads HTML, Markdown, or Word, or prints a PDF. @category export-menu */
  ExportMenu,
} from "./components/editor/ExportMenu";
export {
  /** Creates the editor and reports local document changes. @category editor-shell */
  useEditor,
  /** Starter document with one example of each block and inline mark. @category editor-shell */
  DEFAULT_EDITOR_CONTENT,
  /** Whether a transaction changed the document locally. @category editor-shell */
  isLocalDocChange,
  /** Options for the debounced document callback on `useEditor`. @category editor-shell */
  type ChangeOptions,
  /** `useEditor` options: Tiptap's options plus `onChange`. @category editor-shell */
  type UseEditorOptions,
} from "./components/editor/useEditor";
export {
  /** Saves after edits settle, and again on hide or unmount. @category editor-shell */
  useAutosave,
  /** `idle`, `dirty`, `saving`, `saved`, or `error`. @category editor-shell */
  type AutosaveStatus,
  /** Debounce and flush options for `useAutosave`. @category editor-shell */
  type UseAutosaveOptions,
  /** Status, last save time, error, and `flush` from `useAutosave`. @category editor-shell */
  type UseAutosaveResult,
} from "./components/editor/useAutosave";
export {
  /**
   * Mounts the core editor with a DOM toolbar and slash menu. No React.
   * @category editor-vanilla
   */
  mountBlockcnEditor,
  /** Content, messages, and the change callback for `mountBlockcnEditor`. @category editor-vanilla */
  type MountBlockcnEditorOptions,
  /** The editor `mountBlockcnEditor` returns, plus `destroy`. @category editor-vanilla */
  type MountedEditor,
} from "./editor-vanilla/mount";
export {
  /** Core extensions, with `core` and `starterKit` overrides. @category editor-core */
  createEditorExtensions,
  /** Which core blocks to include, omit, or configure. `findReplace: false` turns find off. `documentStats: false` turns word count off. @category editor-core */
  type CoreOptions,
  /** StarterKit options deep-merged over the defaults. @category editor-core */
  type StarterKitOptions,
} from "./editor-core/schema/extensions";
export {
  /** Word count, character count, and reading time for the document and the selection. @category editor-core */
  useDocumentStats,
  /** Words, characters, blocks, reading time, remaining room, and the selection. @category editor-core */
  type DocumentStats,
  /** `throttleMs`: update at most that often while typing. @category editor-core */
  type UseDocumentStatsOptions,
} from "./components/editor/useDocumentStats";
export {
  /** Default key for every configurable command. @category editor-core */
  DEFAULT_SHORTCUTS,
  /** Renders a shortcut, with Mod as ⌘ or Ctrl. @category editor-core */
  formatShortcut,
  /** Id of a command in `DEFAULT_SHORTCUTS`. @category editor-core */
  type BlockcnCommandId,
  /** A key, a list of keys, or false to disable a command. @category editor-core */
  type ShortcutBinding,
  /** Partial shortcut map accepted by `createEditorExtensions`. @category editor-core */
  type ShortcutsOption,
} from "./editor-core/commands/shortcuts";
export {
  /** Runs a slash item, unless `onSlashSelect` cancels it. @category editor-core */
  acceptSlashItem,
  /** A block that was inserted or deleted. @category editor-core */
  type BlockChange,
  /** Lifecycle hooks passed to `createEditorExtensions`. @category editor-core */
  type BlockcnHookOptions,
  /** A block that moved, with its old and new position. @category editor-core */
  type BlockMove,
  /** A drop the editor is about to handle. @category editor-core */
  type DropInfo,
  /** A paste the editor is about to handle. @category editor-core */
  type PasteInfo,
} from "./editor-core/hooks/blockHooks";
export {
  /** Called when a React node view throws. The node stays in the document. @category editor-core */
  type BlockErrorHandler,
} from "./editor-core/view/blockError";
export {
  /** A block read back by `editor.blocks`, keyed by type. @category editor-core */
  type Block,
  /** `editor.blocks`: read and edit blocks by id. @category editor-core */
  type BlockApi,
  /** A block to insert. `text` is its plain text. @category editor-core */
  type BlockInput,
  /** `before`, `after`, or `nested` inside a toggle or column. @category editor-core */
  type BlockPlacement,
  /** Props the core schema stores on each block type. @category editor-core */
  type BlockPropsMap,
} from "./editor-core/blocks/api";
export {
  /** `Node.create` that stores `storage.blockcn` flags. @category editor-core */
  defineBlockcnNode,
} from "./editor-core/schema/blockcnNode";
export {
  /** Ask AI add-on. `transport` wins over `endpoint`. @category ai-menu */
  ai,
  /** Options for the Ask AI add-on. @category ai-menu */
  type AiOptions,
} from "./components/editor/ai/aiAddon";
export {
  /** Resizable column layout add-on. @category columns */
  columns,
  /** Options for the columns add-on. @category columns */
  type ColumnsOptions,
} from "./components/editor/addons/columnsAddon";
export {
  /** Comment threads anchored to text, with the composer and thread popover. @category comments */
  comments,
  /** `comments()` options, plus `chrome: false` to mount the popover yourself. @category comments */
  type CommentsAddonOptions,
} from "./components/editor/comments/commentsAddon";
export {
  /** Core blocks plus the add-ons you pass. Tables come from `table()`. @category editor-shell */
  createBlockcnEditor,
  /** Stores extensions, slash entries, chrome, and serializers on one add-on. @category editor-core */
  defineAddon,
  /** Custom emoji data and recents for the `:` list and the callout grid. @category mentions */
  emoji,
  /** Options for `emoji()`. @category mentions */
  type EmojiOptions,
  /** One add-on: extensions, slash, chrome, and serializers. @category editor-core */
  type BlockcnAddon,
} from "./components/editor/preset";
export {
  /** Whiteboard add-on. @category excalidraw-block */
  excalidraw,
  /** Options for the whiteboard add-on. @category excalidraw-block */
  type ExcalidrawOptions,
} from "./components/editor/excalidrawAddon";
export {
  /** KaTeX block and inline math add-on. @category math */
  math,
  /** Options for the math add-on. @category math */
  type MathOptions,
} from "./components/editor/addons/mathAddon";
export {
  /** Image, video, audio, file, and link add-on. @category media-blocks */
  media,
} from "./components/editor/mediaAddon";
export {
  /** `@` mentions and the `:` emoji list. @category mentions */
  mentions,
  /** Options for the mentions add-on. `fetchMentions` is required. @category mentions */
  type MentionOptions,
} from "./components/editor/addons/mentionsAddon";
export {
  /** Table add-on, including the row and column toolbar. @category table-toolbar */
  table,
  /** Options for the table add-on. @category table-toolbar */
  type TableOptions,
} from "./components/editor/tableAddon";
export {
  /** Table-of-contents block add-on. @category toc */
  toc,
  /** Options for the table-of-contents add-on. @category toc */
  type TocOptions,
} from "./components/editor/addons/tocAddon";
export {
  /** Version history add-on. Pass `chrome: false` to mount `HistoryPanel` yourself. @category versions */
  versions,
  /** `versions()` options, plus `chrome: false` to mount the panel yourself. @category versions */
  type VersionsAddonOptions,
} from "./components/editor/versions/versionsAddon";
export {
  /** Suggestion mode. Pass `chrome: false` to mount `SuggestionModeToggle` yourself. @category suggestions */
  suggestions,
  /** `suggestions()` options, plus `chrome: false` to mount the toggle yourself. @category suggestions */
  type SuggestionsAddonOptions,
} from "./components/editor/suggestions/suggestionsAddon";
export {
  /** Paste menu for a lone URL. The app fetches metadata. @category link-preview */
  linkPreview,
  /** Options for `linkPreview()`. @category link-preview */
  type LinkPreviewOptions,
} from "./components/editor/linkPreview/linkPreviewAddon";
export {
  /** Footnote references and a list at the end of the document. @category footnotes */
  footnotes,
  /** Options for `footnotes()`. @category footnotes */
  type FootnoteOptions,
} from "./components/editor/footnotes/footnotesAddon";
export {
  /** Page links. The app owns the page tree, search, and routing. @category pages */
  pages,
  /** Options for `pages()`. `fetchPages` is required. @category pages */
  type PagesOptions,
} from "./components/editor/pages/pagesAddon";
export {
  /** Schema version stored on a document and used by migrations. @category editor-core */
  BLOCKCN_SCHEMA_VERSION,
  /** What `onContentError` receives when loaded JSON is still invalid. @category editor-core */
  type ContentErrorInfo,
  /** Rewrites a stored document before the schema check. @category editor-core */
  type DocumentMigration,
} from "./editor-core/schema/contentSchema";
export {
  /** English copy for every editor string. @category editor-core */
  defaultMessages,
  /** Deep-merges a partial locale over the English defaults. @category editor-core */
  mergeMessages,
  /** Fills `{name}` placeholders in a message. @category editor-core */
  format as formatMessage,
  /** The full message catalog. @category editor-core */
  type Messages,
  /** A deep partial of `Messages`, for a locale override. @category editor-core */
  type PartialMessages,
} from "./editor-core/i18n/messages";
export {
  /** The merged messages for the surrounding `Editor`. @category editor-core */
  useMessages,
} from "./components/editor/messagesContext";
export {
  /** Messages for an editor instance, including outside React. @category editor-core */
  getMessages,
  /** Holds the message catalog on the editor. @category editor-core */
  I18n,
} from "./editor-core/i18n/I18n";
export {
  /** Media extensions with no upload function. @category media-blocks */
  mediaExtensions,
  /** Media extensions with your upload options. @category media-blocks */
  createMediaExtensions,
  /** Upload limits, accept list, and `uploadFile` for media. @category media-blocks */
  type MediaExtensionsOptions,
} from "./components/editor/mediaExtensions";
export {
  /** Drop target and upload progress for media files. @category media-blocks */
  MediaUpload,
} from "./components/editor/mediaUpload";
export {
  /** Browser upload to `endpoint`, with optional bearer headers. @category media-blocks */
  createUploadFile,
  /** Function the media blocks call to store a file. @category media-blocks */
  type UploadFileFn,
  /** Progress and abort signal passed into an upload. @category media-blocks */
  type UploadFileOptions,
  /** URL and optional metadata returned by an upload. @category media-blocks */
  type UploadFileResult,
} from "./lib/mediaUpload";
export {
  /** Slash category id for the media blocks. @category media-blocks */
  MEDIA_SLASH_CATEGORY,
} from "./components/editor/mediaSlashItems";
export {
  /** Floating toolbars for image, video, audio, file, and link. @category media-blocks */
  MediaToolbars,
} from "./components/editor/MediaToolbars";
export {
  /** Table extensions used when you are not going through the preset. @category table-toolbar */
  tableExtensions,
  /** Table extensions with your options. @category table-toolbar */
  createTableExtensions,
  /** Named background colours a cell can use. @category table-toolbar */
  tableCellBackgrounds,
} from "./components/editor/tableExtensions";
export {
  /** Slash category id for the table block. @category table-toolbar */
  TABLE_SLASH_CATEGORY,
} from "./components/editor/tableSlashItems";
export {
  /** Floating row and column toolbar. Not in the default preset since the row and column grips replaced it. @category table-toolbar */
  TableToolbar,
} from "./components/editor/TableToolbar";
export {
  /** Menu opened by a table's row and column grips: colour, insert, duplicate, clear, delete, and header toggles. @category table-toolbar */
  TableHandleMenu,
} from "./components/editor/TableHandleMenu";
export {
  /** Whiteboard extensions used when you are not going through the preset. @category excalidraw-block */
  excalidrawExtensions,
  /** Whiteboard extensions with your options. @category excalidraw-block */
  createExcalidrawExtensions,
  /** Resolves the whiteboard theme from the editor theme. @category excalidraw-block */
  excalidrawTheme,
} from "./components/editor/excalidrawExtensions";
export {
  /** Slash category id for the whiteboard block. @category excalidraw-block */
  EXCALIDRAW_SLASH_CATEGORY,
} from "./components/editor/excalidrawSlashItems";
export {
  /** Column extensions used when you are not going through the preset. @category columns */
  columnsExtensions,
  /** Column extensions with your options. @category columns */
  createColumnsExtensions,
  /** Slash category id for the columns block. @category columns */
  COLUMNS_SLASH_CATEGORY,
} from "./components/editor/addons/columns";
export {
  /** Math extensions used when you are not going through the preset. @category math */
  mathExtensions,
  /** Math extensions with your KaTeX options. @category math */
  createMathExtensions,
  /** Slash category id for the math block. @category math */
  MATH_SLASH_CATEGORY,
} from "./components/editor/addons/math";
export {
  /** Mention extensions. `fetchMentions` is required. @category mentions */
  createMentionExtensions,
  /** Mention extensions with an empty suggestion list. @category mentions */
  mentionExtensions,
  /** Slash category for inserting a mention. @category mentions */
  mentionSlashCategory,
  /** Default slash category id for mentions. @category mentions */
  MENTION_SLASH_CATEGORY,
  /** Label shown for a mention suggestion. @category mentions */
  mentionLabel,
  /** Stable swatch for a person's id. @category mentions */
  mentionColor,
  /** Palette name assigned to a mention. @category mentions */
  type MentionColor,
  /** Loads mention suggestions for the text after `@`. @category mentions */
  type FetchMentions,
  /** Options for `createMentionExtensions`. @category mentions */
  type MentionExtensionsOptions,
  /** One suggestion: `id` and `label`. @category mentions */
  type MentionItem,
} from "./components/editor/addons/mentions";
export {
  /** The comment mark, its plugin, and the export hook, without the preset. @category comments */
  createCommentExtensions,
  /** Threads kept in memory; `onChange` hands them to you to save. @category comments */
  createMemoryCommentStore,
  /** Threads in a `Y.Map` on a collaboration document. @category comments */
  createYjsCommentStore,
  /** Anchors a new thread on a range with its first comment. @category comments */
  createCommentThread,
  /** Adds a reply as the current user. @category comments */
  replyToThread,
  /** Changes the text of one of your comments. @category comments */
  editComment,
  /** Deletes one of your comments; the last one takes the thread with it. @category comments */
  deleteComment,
  /** Deletes a thread and removes its highlight. @category comments */
  deleteThread,
  /** Marks a thread resolved and hides its highlight. @category comments */
  resolveThread,
  /** Opens a resolved thread again. @category comments */
  reopenThread,
  /** Whether the current user may add, reply to, and resolve comments. @category comments */
  canComment,
  /** The comments add-on's store and options on an editor, or null. @category comments */
  commentsOf,
  /** Comment marks as numbered footnotes plus a list at the end. @category comments */
  commentFootnotes,
  /** The document with every comment mark removed. @category comments */
  stripCommentMarks,
  /** A comment body with mention tokens as `@Label`. @category comments */
  commentPlainText,
  /** Thread ids anchored in a document, in order. @category comments */
  threadIdsInDoc,
  /** First and last position of a thread's anchor. @category comments */
  threadRange,
  /** Options for `createCommentExtensions`. @category comments */
  type CommentsOptions,
  /** Who wrote a comment. @category comments */
  type CommentAuthor,
  /** One comment in a thread. @category comments */
  type CommentEntry,
  /** A thread: status, quote, and comments. @category comments */
  type CommentThread,
  /** `open` or `resolved`. @category comments */
  type CommentThreadStatus,
  /** Storage interface for threads. @category comments */
  type CommentStore,
  /** A person offered after `@` in a comment. @category comments */
  type CommentMentionItem,
  /** Loads people for `@` in a comment. @category comments */
  type FetchCommentMentions,
  /** Options for `createMemoryCommentStore`. @category comments */
  type MemoryCommentStoreOptions,
  /** Options for `commentFootnotes`. @category comments */
  type CommentFootnotesOptions,
  /** The `Y.Doc` methods the Yjs store uses. @category comments */
  type YDocLike,
  /** The `Y.Map` methods the Yjs store uses. @category comments */
  type YMapLike,
} from "./components/editor/comments/comments";
export {
  /** Composer for a new comment and the open thread's popover. @category comments */
  CommentsLayer,
} from "./components/editor/comments/CommentsLayer";
export {
  /** Every anchored thread, open or resolved; works read-only. @category comments */
  CommentsSidebar,
} from "./components/editor/comments/CommentsSidebar";
export {
  /** Every thread in the editor's store, for your own UI. @category comments */
  useCommentThreads,
} from "./components/editor/comments/useComments";
export {
  /** How often a versions editor snapshots a changed document. @category versions */
  DEFAULT_VERSION_INTERVAL_MS,
  /** Versions kept in memory. @category versions */
  createMemoryVersionStore,
  /** Versions on the example server. `checkout` requires a write token. @category versions */
  createServerVersionStorage,
  /** The versions extension without the history panel. @category versions */
  createVersionExtensions,
  /** Insertions and deletions between two documents. @category versions */
  diffDocuments,
  /** The versions add-on on an editor, or null. @category versions */
  versionsOf,
  /** One step of a text diff. @category versions */
  type DiffPart,
  /** Options for `createVersionExtensions`. @category versions */
  type VersionsOptions,
  /** Where versions are stored. @category versions */
  type VersionStorage,
  /** A saved version and its snapshot. @category versions */
  type VersionRecord,
  /** A saved version without its snapshot. @category versions */
  type VersionMeta,
  /** Someone recorded on a version. @category versions */
  type VersionAuthor,
} from "./components/editor/versions/versions";
export {
  /** The history panel: list, preview, diff, name, and restore. @category versions */
  HistoryPanel,
} from "./components/editor/versions/HistoryPanel";
export {
  /** The editing, suggesting, and viewing toggle. @category suggestions */
  SuggestionModeToggle,
} from "./components/editor/suggestions/SuggestionModeToggle";
export {
  /** Suggestion cards. The comments sidebar mounts these when both add-ons are installed. @category suggestions */
  SuggestionCards,
} from "./components/editor/suggestions/SuggestionCards";
export {
  /** Extensions for suggestion mode without the toggle. @category suggestions */
  createSuggestionExtensions,
  /** The suggestions add-on on an editor, or null. @category suggestions */
  suggestionsOf,
  /** The current editing, suggesting, or viewing mode. @category suggestions */
  suggestionMode,
  /** Suggestions in document order. @category suggestions */
  suggestionItems,
  /** Someone a suggestion is attributed to. @category suggestions */
  type SuggestionAuthor,
  /** `editing`, `suggesting`, or `viewing`. @category suggestions */
  type SuggestionMode,
  /** One suggestion, as the sidebar lists it. @category suggestions */
  type SuggestionItem,
  /** Options for `createSuggestionExtensions`. @category suggestions */
  type SuggestionsOptions,
} from "./components/editor/suggestions/suggestions";
export {
  /** Contents extensions used when you are not going through the preset. @category toc */
  tocExtensions,
  /** Contents extensions with your heading levels. @category toc */
  createTocExtensions,
  /** Slash category id for the contents block. @category toc */
  TOC_SLASH_CATEGORY,
} from "./components/editor/addons/toc";
export {
  /** Reads a text response as one chunk. @category ai-menu */
  plainTextTransport,
  /** Reads `text/event-stream` chunks. @category ai-menu */
  sseTransport,
  /** Adapts a Vercel AI SDK stream. @category ai-menu */
  aiSdkTransport,
  /** Error thrown by a transport and shown in the panel. @category ai-menu */
  AskAIError,
  /** Document text around the selection, sent with a request. @category ai-menu */
  type AskAIContext,
  /** One Ask AI request: action, selection, and instruction. @category ai-menu */
  type AskAIRequest,
  /** Yields completion chunks and stops when `signal` aborts. @category ai-menu */
  type AskAITransport,
  /** Headers and URL options for the plain-text transport. @category ai-menu */
  type HttpTransportOptions,
  /** Headers and URL options for the SSE transport. @category ai-menu */
  type SseTransportOptions,
} from "./components/editor/ai/transport";
export {
  /** Collects title and nearby block text for an Ask AI request. @category ai-menu */
  collectAskAIContext,
  /** How much surrounding text `collectAskAIContext` includes. @category ai-menu */
  type AskAIContextOptions,
} from "./components/editor/ai/documentContext";
export type {
  /** Tiptap's JSON document. What `getJSON` and `renderDocument` take. @category editor-core */
  JSONContent,
} from "@tiptap/core";
export {
  /** HTML for a stored document. No DOM and no React. @category export-menu */
  renderDocument,
} from "./lib/export/serialize";
export {
  /** The serializer map stored on one editor. @category export-menu */
  exportRegistryOf,
  /** Turns a drawing scene into a PNG data URL while exporting. @category export-menu */
  type DrawingCollector,
  /** Serializers and drawing collector stored for one editor. @category export-menu */
  type ExportRegistryData,
  /** Rewrites the document before an export serializes it. @category export-menu */
  type ExportDocPreparer,
  /** HTML function for one node type. @category export-menu */
  type NodeSerializer,
  /** Node type to HTML serializer. @category export-menu */
  type SerializerMap,
} from "./lib/export/registry";
