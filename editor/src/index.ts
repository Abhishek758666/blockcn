/**
 * Package entry for workspace consumers (the landing app).
 * The Vite app still boots from `main.tsx`; this file is not that entry.
 */
export { Editor } from "./components/editor/Editor";
export { ExportMenu } from "./components/editor/ExportMenu";
export {
  useEditor,
  DEFAULT_EDITOR_CONTENT,
  isLocalDocChange,
  type ChangeOptions,
  type UseEditorOptions,
} from "./components/editor/useEditor";
export {
  useAutosave,
  type AutosaveStatus,
  type UseAutosaveOptions,
  type UseAutosaveResult,
} from "./components/editor/useAutosave";
export { createEditorExtensions, type CoreOptions, type StarterKitOptions } from "./editor-core/schema/extensions";
export {
  DEFAULT_SHORTCUTS,
  formatShortcut,
  type BlockcnCommandId,
  type ShortcutBinding,
  type ShortcutsOption,
} from "./editor-core/commands/shortcuts";
export {
  acceptSlashItem,
  type BlockChange,
  type BlockcnHookOptions,
  type BlockMove,
  type DropInfo,
  type PasteInfo,
} from "./editor-core/hooks/blockHooks";
export {
  type Block,
  type BlockApi,
  type BlockInput,
  type BlockPlacement,
  type BlockPropsMap,
} from "./editor-core/blocks/api";
export { defineBlockcnNode } from "./editor-core/schema/blockcnNode";
export {
  ai,
  columns,
  createBlockcnEditor,
  defineAddon,
  excalidraw,
  math,
  media,
  mentions,
  table,
  toc,
  type AiOptions,
  type BlockcnAddon,
  type ColumnsOptions,
  type ExcalidrawOptions,
  type MathOptions,
  type MentionOptions,
  type TableOptions,
  type TocOptions,
} from "./components/editor/preset";
export {
  BLOCKCN_SCHEMA_VERSION,
  type ContentErrorInfo,
  type DocumentMigration,
} from "./editor-core/schema/contentSchema";
export {
  defaultMessages,
  mergeMessages,
  format as formatMessage,
  type Messages,
  type PartialMessages,
} from "./editor-core/i18n/messages";
export { useMessages } from "./editor-core/i18n/context";
export { getMessages, I18n } from "./editor-core/i18n/I18n";
export {
  mediaExtensions,
  createMediaExtensions,
  type MediaExtensionsOptions,
} from "./components/editor/mediaExtensions";
export { MediaUpload } from "./components/editor/mediaUpload";
export {
  createUploadFile,
  type UploadFileFn,
  type UploadFileOptions,
  type UploadFileResult,
} from "./lib/mediaUpload";
export { MEDIA_SLASH_CATEGORY } from "./components/editor/mediaSlashItems";
export { MediaToolbars } from "./components/editor/MediaToolbars";
export { tableExtensions, createTableExtensions, tableCellBackgrounds } from "./components/editor/tableExtensions";
export { TABLE_SLASH_CATEGORY } from "./components/editor/tableSlashItems";
export { TableToolbar } from "./components/editor/TableToolbar";
export { excalidrawExtensions, createExcalidrawExtensions, excalidrawTheme } from "./components/editor/excalidrawExtensions";
export { EXCALIDRAW_SLASH_CATEGORY } from "./components/editor/excalidrawSlashItems";
export { columnsExtensions, createColumnsExtensions, COLUMNS_SLASH_CATEGORY } from "./components/editor/addons/columns";
export { mathExtensions, createMathExtensions, MATH_SLASH_CATEGORY } from "./components/editor/addons/math";
export {
  createMentionExtensions,
  mentionExtensions,
  mentionSlashCategory,
  MENTION_SLASH_CATEGORY,
  mentionLabel,
  type FetchMentions,
  type MentionExtensionsOptions,
  type MentionItem,
} from "./components/editor/addons/mentions";
export { tocExtensions, createTocExtensions, TOC_SLASH_CATEGORY } from "./components/editor/addons/toc";
export {
  plainTextTransport,
  sseTransport,
  aiSdkTransport,
  AskAIError,
  type AskAIContext,
  type AskAIRequest,
  type AskAITransport,
  type HttpTransportOptions,
  type SseTransportOptions,
} from "./components/editor/ai/transport";
export { collectAskAIContext, type AskAIContextOptions } from "./components/editor/ai/documentContext";
export type { JSONContent } from "@tiptap/core";
export { renderDocument } from "./lib/export/serialize";
export {
  exportRegistryOf,
  type DrawingCollector,
  type ExportRegistryData,
  type NodeSerializer,
  type SerializerMap,
} from "./lib/export/registry";
