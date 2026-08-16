import { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { editorExtensions } from "@/editor-core/schema/extensions";
import { SideMenu } from "@/components/editor/SideMenu";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { MediaToolbar } from "@/components/editor/MediaToolbar";
import { TableToolbar } from "@/components/editor/TableToolbar";
import { SketchToolbar } from "@/components/editor/SketchToolbar";
import { OutlineNav } from "@/components/editor/OutlineNav";
import "@/components/editor/editor.css";

interface EditorProps {
  initialContent?: string;
  readonly?: boolean;
}

export function Editor({
  initialContent = `<h1>Untitled</h1>
  <p>Type "/" for commands, or just start writing…</p>
  <h1>Getting started</h1>
  <p>Add more Heading 1 blocks to see them in the outline on the right.</p>
  <h1>Ideas</h1>
  <p>Drag blocks with the grip handle, or press "/" for the slash menu.</p>`,
  readonly = false,
}: EditorProps) {
  const editor = useEditor(
    {
      extensions: editorExtensions,
      content: initialContent,
      editable: !readonly,
      editorProps: {
        attributes: {
          class: "notion-editor",
        },
      },
    },
    [editorExtensions],
  );

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!readonly);
  }, [editor, readonly]);

  if (!editor) return null;

  return (
    <>
      <div className="relative pl-14" style={{ scrollBehavior: "smooth" }}>
        <EditorContent editor={editor} />
        {!readonly && (
          <>
            <SideMenu editor={editor} />
            <FormattingToolbar editor={editor} />
            <MediaToolbar editor={editor} nodeType="image" />
            <MediaToolbar editor={editor} nodeType="videoBlock" />
            <MediaToolbar editor={editor} nodeType="audioBlock" />
            <MediaToolbar editor={editor} nodeType="fileBlock" />
            <MediaToolbar editor={editor} nodeType="linkBlock" />
            <TableToolbar editor={editor} />
            <SketchToolbar editor={editor} />
          </>
        )}
      </div>
      <OutlineNav editor={editor} />
    </>
  );
}
