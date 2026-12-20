"use client";

import { Editor } from "@/components/editor/Editor";
import { createBlockcnEditor } from "@/components/editor/preset";
import { useEditor } from "@/components/editor/useEditor";

const kit = createBlockcnEditor();

export default function EditorBody() {
  const editor = useEditor({ extensions: kit.extensions });
  return (
    <Editor editor={editor}>
      <Editor.Frame>
        <Editor.Content />
        <Editor.Chrome />
      </Editor.Frame>
      <Editor.Outline />
    </Editor>
  );
}
