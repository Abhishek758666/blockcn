import type { ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { Editor } from "@/components/editor/Editor";

/** Override `--blockcn-*` on a parent. `classNames` adds classes without editing `editor.css`. */
export function ThemedEditor({ editor, children }: { editor: EditorInstance | null; children?: ReactNode }) {
  return (
    <div className="themed-editor">
      <Editor editor={editor} className="rounded-lg" classNames={{ frame: "max-w-3xl", content: "min-h-40" }}>
        {children}
      </Editor>
    </div>
  );
}
