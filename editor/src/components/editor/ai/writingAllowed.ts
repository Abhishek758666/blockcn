import type { Editor } from "@tiptap/core";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";

/** False while the editor is read-only or locked by another feature. */
export function writingAllowed(editor: Editor): boolean {
  return editor.isEditable && !isEditorLocked(editor);
}
