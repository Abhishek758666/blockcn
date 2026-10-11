import type { ComponentProps, ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { EditorContent, useEditorState } from "@tiptap/react";
import { SideMenu } from "@/components/editor/SideMenu";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { OutlineNav } from "@/components/editor/OutlineNav";
import { ExportMenu } from "@/components/editor/ExportMenu";
import { EditorContext, useEditorContext } from "@/editor-core/context";
import { cn } from "@/lib/utils";
import "@/components/editor/editor.css";

export { useEditorContext };

type RootProps = {
  editor: EditorInstance | null;
  children?: ReactNode;
};

function EditorRoot({ editor, children }: RootProps) {
  if (!editor) return null;
  return (
    <EditorContext.Provider value={{ editor }}>
      {children}
    </EditorContext.Provider>
  );
}

type FrameProps = {
  className?: string;
  children?: ReactNode;
};

function EditorFrame({ className, children }: FrameProps) {
  return (
    <div
      className={cn("relative pl-14", className)}
      style={{ scrollBehavior: "smooth" }}
    >
      {children}
    </div>
  );
}

function EditorContentPart(
  props: Omit<ComponentProps<typeof EditorContent>, "editor">,
) {
  const editor = useEditorContext();
  return <EditorContent editor={editor} {...props} />;
}

function EditorSideMenu(
  props: Omit<ComponentProps<typeof SideMenu>, "editor">,
) {
  const editor = useEditorContext();
  return <SideMenu editor={editor} {...props} />;
}

function EditorFormattingToolbar(
  props: Omit<ComponentProps<typeof FormattingToolbar>, "editor">,
) {
  const editor = useEditorContext();
  return <FormattingToolbar editor={editor} {...props} />;
}

function EditorOutline(
  props: Omit<ComponentProps<typeof OutlineNav>, "editor">,
) {
  const editor = useEditorContext();
  return <OutlineNav editor={editor} {...props} />;
}

function EditorExport(
  props: Omit<ComponentProps<typeof ExportMenu>, "editor">,
) {
  const editor = useEditorContext();
  return <ExportMenu editor={editor} {...props} />;
}

/** Block chrome + floating toolbars, hidden while the editor is read-only. */
function EditorChrome({ children }: { children?: ReactNode }) {
  const editor = useEditorContext();
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable,
  });
  if (!editable) return null;
  return (
    <>
      {children ?? (
        <>
          <EditorSideMenu />
          <EditorFormattingToolbar />
        </>
      )}
    </>
  );
}

function EditorDefault() {
  return (
    <>
      <EditorFrame>
        <EditorContentPart />
        <EditorChrome />
      </EditorFrame>
      <EditorOutline />
    </>
  );
}

export const Editor = Object.assign(EditorRoot, {
  Root: EditorRoot,
  Frame: EditorFrame,
  Content: EditorContentPart,
  SideMenu: EditorSideMenu,
  FormattingToolbar: EditorFormattingToolbar,
  Outline: EditorOutline,
  Export: EditorExport,
  Chrome: EditorChrome,
  Default: EditorDefault,
});
