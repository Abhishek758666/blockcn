import { useLayoutEffect, useMemo, type ComponentProps, type ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { EditorContent, useEditorState } from "@tiptap/react";
import { SideMenu } from "@/components/editor/SideMenu";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { OutlineNav } from "@/components/editor/OutlineNav";
import { ExportMenu } from "@/components/editor/ExportMenu";
import { EditorContext, useEditorContext } from "@/editor-core/context";
import { MessagesContext } from "@/editor-core/i18n/context";
import { setEditorMessages } from "@/editor-core/i18n/I18n";
import { mergeMessages, type PartialMessages } from "@/editor-core/i18n/messages";
import { cn } from "@/lib/utils";
import "@/components/editor/editor.css";

export { useEditorContext };

type RootProps = {
  editor: EditorInstance | null;
  /**
   * Translations or rewordings, deep-merged over the English defaults
   * (`defaultMessages`). Keep the object stable (module scope or useMemo).
   */
  messages?: PartialMessages;
  children?: ReactNode;
};

function EditorRoot({ editor, messages, children }: RootProps) {
  const merged = useMemo(() => mergeMessages(messages), [messages]);
  // The editor's own copy is for code outside React: placeholders, popups.
  useLayoutEffect(() => {
    if (editor) setEditorMessages(editor, merged);
  }, [editor, merged]);
  if (!editor) return null;
  return (
    <EditorContext.Provider value={{ editor }}>
      <MessagesContext.Provider value={merged}>{children}</MessagesContext.Provider>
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
          <SideMenu />
          <FormattingToolbar />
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
  SideMenu,
  FormattingToolbar,
  Outline: EditorOutline,
  Export: EditorExport,
  Chrome: EditorChrome,
  Default: EditorDefault,
});
