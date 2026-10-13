import type { Editor } from "@tiptap/core";

export function hasNode(editor: Editor, name: string): boolean {
  return Boolean(editor.schema.nodes[name]);
}

export function hasMark(editor: Editor, name: string): boolean {
  return Boolean(editor.schema.marks[name]);
}

export function hasExtension(editor: Editor, name: string): boolean {
  return editor.extensionManager.extensions.some((extension) => extension.name === name);
}

/** Heading levels the installed Heading extension accepts. Empty when heading is off. */
export function headingLevelsOf(editor: Editor): number[] {
  const extension = editor.extensionManager.extensions.find((entry) => entry.name === "heading");
  const levels = (extension?.options as { levels?: number[] } | undefined)?.levels;
  return Array.isArray(levels) ? levels : [];
}

const NODE_BY_ID: Record<string, string> = {
  bulletList: "bulletList",
  orderedList: "orderedList",
  taskList: "taskList",
  blockquote: "blockquote",
  codeBlock: "codeBlock",
  callout: "callout",
  toggle: "toggle",
  horizontalRule: "horizontalRule",
};

/**
 * Whether a core slash or Turn-into id exists in this editor.
 * Ids this map does not know (add-on items) stay available.
 */
export function coreBlockAvailable(editor: Editor, id: string): boolean {
  const heading = /^heading(\d)$/.exec(id);
  if (heading) return headingLevelsOf(editor).includes(Number(heading[1]));
  if (id === "paragraph") return hasNode(editor, "paragraph");
  const node = NODE_BY_ID[id];
  if (!node) return true;
  return hasNode(editor, node);
}
