import { Editor, type Extensions, type JSONContent } from "@tiptap/core";
import { editorExtensions } from "@/editor-core/schema/extensions";
import { mediaExtensions } from "@/components/editor/mediaExtensions";
import { tableExtensions } from "@/components/editor/tableExtensions";
import { excalidrawExtensions } from "@/components/editor/excalidrawExtensions";

/**
 * The app's full schema: core plus the media, table, and Excalidraw addons.
 * Their React node views are registered but never mounted, since the editor
 * has no element.
 */
export const fullSchemaExtensions: Extensions = [
  ...editorExtensions,
  ...mediaExtensions,
  ...tableExtensions,
  ...excalidrawExtensions,
];

/** Headless editor (no element, so nothing is mounted or rendered). */
export function createEditor(
  content: JSONContent | string,
  extensions: Extensions = fullSchemaExtensions,
): Editor {
  return new Editor({ extensions, content });
}

export const text = (
  value: string,
  marks?: JSONContent["marks"],
): JSONContent => (marks ? { type: "text", text: value, marks } : { type: "text", text: value });

export const p = (...content: JSONContent[]): JSONContent => ({
  type: "paragraph",
  content,
});

export const h = (level: number, value: string): JSONContent => ({
  type: "heading",
  attrs: { level },
  content: [text(value)],
});

export const doc = (...content: JSONContent[]): JSONContent => ({
  type: "doc",
  content,
});
