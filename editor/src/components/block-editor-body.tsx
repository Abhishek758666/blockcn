"use client";

import { Editor } from "@/components/editor/Editor";
import { createBlockcnEditor } from "@/components/editor/preset";
import { useEditor } from "@/components/editor/useEditor";

const kit = createBlockcnEditor();

export default function EditorBody() {
  const editor = useEditor({ extensions: kit.extensions });
  return (
    <Editor editor={editor} className="mx-auto block w-full min-w-0 max-w-4xl bg-background text-foreground">
      <Editor.Frame className="pe-4 pt-6 pb-24 md:pe-14 md:pt-10">
        <Editor.Content />
        <Editor.Chrome />
      </Editor.Frame>
      <Editor.Outline />
    </Editor>
  );
}
