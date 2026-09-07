import {
  createContext,
  useContext,
  type ComponentProps,
  type ReactNode,
} from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { EditorContent } from "@tiptap/react";
import { SideMenu } from "@/components/editor/SideMenu";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { MediaToolbar } from "@/components/editor/MediaToolbar";
import { TableToolbar } from "@/components/editor/TableToolbar";
import { OutlineNav } from "@/components/editor/OutlineNav";
import { ExportMenu } from "@/components/editor/ExportMenu";
import { cn } from "@/lib/utils";
import "@/components/editor/editor.css";

const MEDIA_NODE_TYPES = [
  "image",
  "videoBlock",
  "audioBlock",
  "fileBlock",
  "linkBlock",
] as const;

type EditorContextValue = {
  editor: EditorInstance;
};

const EditorContext = createContext<EditorContextValue | null>(null);

export function useEditorContext(): EditorInstance {
  const value = useContext(EditorContext);
  if (!value) {
    throw new Error("Editor parts must be rendered inside Editor.Root");
  }
  return value.editor;
}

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

function EditorMediaToolbar(
  props: Omit<ComponentProps<typeof MediaToolbar>, "editor">,
) {
  const editor = useEditorContext();
  return <MediaToolbar editor={editor} {...props} />;
}

function EditorMediaToolbars() {
  return (
    <>
      {MEDIA_NODE_TYPES.map((nodeType) => (
        <EditorMediaToolbar key={nodeType} nodeType={nodeType} />
      ))}
    </>
  );
}

function EditorTableToolbar(
  props: Omit<ComponentProps<typeof TableToolbar>, "editor">,
) {
  const editor = useEditorContext();
  return <TableToolbar editor={editor} {...props} />;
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
  if (!editor.isEditable) return null;
  return (
    <>
      {children ?? (
        <>
          <EditorSideMenu />
          <EditorFormattingToolbar />
          <EditorMediaToolbars />
          <EditorTableToolbar />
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
  MediaToolbar: EditorMediaToolbar,
  MediaToolbars: EditorMediaToolbars,
  TableToolbar: EditorTableToolbar,
  Outline: EditorOutline,
  Export: EditorExport,
  Chrome: EditorChrome,
  Default: EditorDefault,
});
