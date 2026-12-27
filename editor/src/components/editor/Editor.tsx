"use client";

import { lazy, Suspense, useContext, useLayoutEffect, useMemo, createContext, type ComponentProps, type ReactNode } from "react";
import type { Editor as EditorInstance } from "@tiptap/core";
import { EditorContent, useEditorState } from "@tiptap/react";
import { SideMenu } from "./SideMenu";
import { FormattingToolbar } from "./FormattingToolbar";
import { BlockAnnouncer } from "./BlockAnnouncer";
import { MarkdownPasteNotice } from "./MarkdownPasteNotice";
import { findPluginKey } from "../../editor-core/find/findExtension";
import { DocumentStats } from "./DocumentStats";
import { EditorContext, useEditorContext } from "../../components/editor/editorContext";
import { MessagesContext } from "../../components/editor/messagesContext";
import { getMessages, setEditorMessages } from "../../editor-core/i18n/I18n";
import { mergeMessages, type PartialMessages } from "../../editor-core/i18n/messages";
import type { TextDirection } from "../../editor-core/direction";
import { DirectionContext, useDirection } from "./useDirection";
import { DirectionProvider } from "./kit";
import { cn } from "@/lib/utils";
import "./editor.css";

export { useEditorContext };

export type EditorClassNames = {
  root?: string;
  frame?: string;
  content?: string;
};

const EditorClassNamesContext = createContext<EditorClassNames>({});

function slotClass(value: string | EditorClassNames | undefined, slot: keyof EditorClassNames): string | undefined {
  if (!value) return undefined;
  return typeof value === "string" ? value : value[slot];
}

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
  /** Extra classes on the root wrapper (`display: contents`, so it does not add a box). */
  className?: string;
  /** Slot classes. A string is extra classes on the root; an object targets root, frame, and content. */
  classNames?: string | EditorClassNames;
  children?: ReactNode;
};

function EditorRoot({ editor, messages, dir, className, classNames, children }: RootProps) {
  // Without the prop, the editor's own messages (set on its extensions) win; only an explicit prop replaces them.
  const merged = useMemo(() => (messages ? mergeMessages(messages) : getMessages(editor)), [messages, editor]);
  // Keep DirectionProvider mounted whether or not `dir` is set. Inserting it
  // remounts the editor chrome while the TipTap view is down, and SideMenu then
  // reads `editor.view` before the view is back.
  const popupDir = useDirection(editor);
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
  const slots = typeof classNames === "string" ? {} : (classNames ?? {});
  const content = (
    <EditorClassNamesContext.Provider value={slots}>
      <EditorContext.Provider value={{ editor }}>
        <MessagesContext.Provider value={merged}>
          <DirectionContext.Provider value={dir ?? null}>
            <BlockAnnouncer />
            {children}
          </DirectionContext.Provider>
        </MessagesContext.Provider>
      </EditorContext.Provider>
    </EditorClassNamesContext.Provider>
  );
  return (
    <div data-blockcn-root="" className={cn("contents", className, slotClass(classNames, "root"))}>
      <DirectionProvider dir={dir ?? popupDir}>{content}</DirectionProvider>
    </div>
  );
}

type FrameProps = {
  className?: string;
  /** Extra classes, or slot classes (only `frame` is applied here). */
  classNames?: string | EditorClassNames;
  children?: ReactNode;
};

const FindReplacePanel = lazy(() => import("./FindReplacePanel").then((module) => ({ default: module.FindReplacePanel })));

function FrameSearch() {
  const editor = useEditorContext();
  const open = useEditorState({
    editor,
    selector: ({ editor: current }) => findPluginKey.getState(current.state)?.open,
  });
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <FindReplacePanel />
    </Suspense>
  );
}

function EditorFrame({ className, classNames, children }: FrameProps) {
  const dir = useContext(DirectionContext);
  const slots = useContext(EditorClassNamesContext);
  return (
    // The block-handle gutter is on the start side: left in LTR, right in RTL.
    <div
      data-editor-frame=""
      data-blockcn-frame=""
      dir={dir ?? undefined}
      className={cn("relative ps-14", slots.frame, className, slotClass(classNames, "frame"))}
      style={{ scrollBehavior: "smooth" }}
    >
      <FrameSearch />
      {children}
    </div>
  );
}

function EditorContentPart({
  className,
  classNames,
  ...props
}: Omit<ComponentProps<typeof EditorContent>, "editor"> & { classNames?: string | EditorClassNames }) {
  const editor = useEditorContext();
  const slots = useContext(EditorClassNamesContext);
  return (
    <EditorContent
      {...props}
      editor={editor}
      data-blockcn-content=""
      className={cn(slots.content, className, slotClass(classNames, "content"))}
    />
  );
}

const OutlineNav = lazy(() => import("./OutlineNav").then((module) => ({ default: module.OutlineNav })));

function EditorOutline(
  props: Omit<ComponentProps<typeof OutlineNav>, "editor">,
) {
  const editor = useEditorContext();
  return (
    <Suspense fallback={null}>
      <OutlineNav editor={editor} {...props} />
    </Suspense>
  );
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
    <div data-blockcn-chrome="" className="contents">
      {children ?? (
        <>
          <SideMenu />
          <FormattingToolbar />
        </>
      )}
      <MarkdownPasteNotice />
    </div>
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
  Stats: DocumentStats,
  Chrome: EditorChrome,
  Default: EditorDefault,
});
