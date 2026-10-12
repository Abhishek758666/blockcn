import { useContext, useLayoutEffect, useMemo, type ComponentProps, type ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { EditorContent, useEditorState } from "@tiptap/react";
import { SideMenu } from "./SideMenu";
import { FormattingToolbar } from "./FormattingToolbar";
import { OutlineNav } from "./OutlineNav";
import { ExportMenu } from "./ExportMenu";
import { MarkdownPasteNotice } from "./MarkdownPasteNotice";
import { EditorContext, useEditorContext } from "../../editor-core/context";
import { MessagesContext } from "../../editor-core/i18n/context";
import { getMessages, setEditorMessages } from "../../editor-core/i18n/I18n";
import { mergeMessages, type PartialMessages } from "../../editor-core/i18n/messages";
import { DirectionContext, type TextDirection } from "../../editor-core/direction";
import { Direction } from "radix-ui";
import { cn } from "@/lib/utils";
import "./editor.css";

export { useEditorContext };

type RootProps = {
  editor: EditorInstance | null;
  /**
   * Translations or rewordings, deep-merged over the English defaults
   * (`defaultMessages`). Keep the object stable (module scope or useMemo).
   * Omit it to use the messages configured on the extensions
   * (`createEditorExtensions({ messages })`).
   */
  messages?: PartialMessages;
  /**
   * Reading direction. Set on `Editor.Frame` and the editable element, and
   * passed to menus and popovers. Omit it to inherit the page's `dir`.
   */
  dir?: TextDirection;
  children?: ReactNode;
};

function EditorRoot({ editor, messages, dir, children }: RootProps) {
  // Without the prop, the editor's own messages (set on its extensions) win; only an explicit prop replaces them.
  const merged = useMemo(() => (messages ? mergeMessages(messages) : getMessages(editor)), [messages, editor]);
  // The editor's own copy is for code outside React: placeholders, popups.
  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (messages) setEditorMessages(editor, merged);
    // An accessible name for the editable area, unless the app set its own.
    const dom = editor.view.dom as HTMLElement;
    if (!dom.hasAttribute("aria-label") || dom.hasAttribute("data-blockcn-label")) {
      dom.setAttribute("aria-label", merged.editor.label);
      dom.setAttribute("data-blockcn-label", "");
    }
  }, [editor, merged, messages]);
  // On the editable element too, so popups anchored outside the frame can read it.
  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const dom = editor.view.dom as HTMLElement;
    if (dir) dom.setAttribute("dir", dir);
    else dom.removeAttribute("dir");
  }, [editor, dir]);
  if (!editor) return null;
  const content = (
    <EditorContext.Provider value={{ editor }}>
      <MessagesContext.Provider value={merged}>
        <DirectionContext.Provider value={dir ?? null}>{children}</DirectionContext.Provider>
      </MessagesContext.Provider>
    </EditorContext.Provider>
  );
  return dir ? <Direction.Provider dir={dir}>{content}</Direction.Provider> : content;
}

type FrameProps = {
  className?: string;
  children?: ReactNode;
};

function EditorFrame({ className, children }: FrameProps) {
  const dir = useContext(DirectionContext);
  return (
    // The block-handle gutter is on the start side: left in LTR, right in RTL.
    <div
      data-editor-frame=""
      dir={dir ?? undefined}
      className={cn("relative ps-14", className)}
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
      <MarkdownPasteNotice />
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
