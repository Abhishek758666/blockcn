/**
 * Package entry for workspace consumers (the landing app).
 * The Vite app still boots from `main.tsx`; this file is not that entry.
 */
export { Editor } from "@/components/editor/Editor";
export {
  useEditor,
  DEFAULT_EDITOR_CONTENT,
} from "@/components/editor/useEditor";
export { createEditorExtensions } from "@/editor-core/schema/extensions";
export { mediaExtensions } from "@/components/editor/mediaExtensions";
export { MEDIA_SLASH_CATEGORY } from "@/components/editor/mediaSlashItems";
export { MediaToolbars } from "@/components/editor/MediaToolbars";
export { tableExtensions } from "@/components/editor/tableExtensions";
export { TABLE_SLASH_CATEGORY } from "@/components/editor/tableSlashItems";
export { TableToolbar } from "@/components/editor/TableToolbar";
export { excalidrawExtensions } from "@/components/editor/excalidrawExtensions";
export { EXCALIDRAW_SLASH_CATEGORY } from "@/components/editor/excalidrawSlashItems";
export type { JSONContent } from "@tiptap/core";
