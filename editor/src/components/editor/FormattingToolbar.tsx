"use client";

/* oxlint-disable react/only-export-components -- compound component */
import type { ComponentProps, ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { shouldShowTextToolbar } from "../../editor-core/schema/blockcnNode";
import { EditorContext, useEditorContext } from "../../components/editor/editorContext";
import { useMessages } from "../../components/editor/messagesContext";
import { popupSize } from "../../editor-core/popup";
import { useRovingToolbar } from "./useRovingToolbar";
import { ColorPicker, HighlightPicker } from "./formattingSwatches";
import { CommentButton } from "./formattingComment";
import {
  AlignToggle,
  AskAIButton,
  BoldButton,
  CodeButton,
  ItalicButton,
  LinkPopover,
  MarkToggle,
  StrikeButton,
  SubscriptButton,
  SuperscriptButton,
  ToolbarButton,
  ToolbarItems,
  ToolbarSeparator,
  TurnIntoButton,
  UnderlineButton,
  type ToolbarItemId,
} from "./formattingControls";
import { cn } from "@/lib/utils";

export type { ToolbarItemId };

interface FormattingToolbarProps {
  /** Overrides the editor from context. */
  editor?: Editor;
  /** Renders the "Ask AI" button when provided — omit if ai-menu isn't installed. Ignored when `children` is set. */
  onAskAI?: () => void;
  /** Replaces the default visibility check. */
  shouldShow?: ComponentProps<typeof BubbleMenu>["shouldShow"];
  /**
   * Replaces the default controls. The buttons stay in the roving toolbar.
   * `items` and `filter` are ignored while `children` is set.
   */
  children?: ReactNode;
  /** Order and subset of the default controls. `children` wins when set. */
  items?: readonly ToolbarItemId[];
  /** Drops controls from `items`, or from the defaults when `items` is omitted. */
  filter?: (id: ToolbarItemId) => boolean;
  className?: string;
}

function FormattingToolbarRoot({
  editor: editorProp,
  shouldShow,
  className,
  children,
}: Omit<FormattingToolbarProps, "onAskAI" | "items" | "filter">) {
  const editor = useEditorContext(editorProp);
  const label = useMessages(editor).toolbar.label;
  // Destructured: React Compiler lint reads `x.ref` as a ref object and flags the whole result during render.
  const { ref: attachToolbar, onKeyDown: onToolbarKeyDown, onFocus: onToolbarFocus } = useRovingToolbar(editor);
  // The default toolbar only shows for a selection. While the caret is just typing, its
  // controls are not mounted, so none of their state selectors run on each keystroke.
  // A custom `shouldShow` may show it for a caret, so it keeps the controls mounted.
  const mounted = useEditorState({
    editor,
    selector: ({ editor: current }) => shouldShow != null || !current.state.selection.empty,
  });
  return (
    <EditorContext.Provider value={{ editor }}>
      <BubbleMenu
        editor={editor}
        // BubbleMenu runs flip before its 8px offset, so flip's padding covers the offset and a
        // margin. Otherwise a selection near the top fits "on paper", the offset pushes the toolbar
        // past the edge, and `size` squashes it until its buttons are cut off.
        options={{ placement: "top", flip: { padding: 16 }, shift: { padding: 8 }, size: popupSize }}
        shouldShow={shouldShow ?? shouldShowTextToolbar}
        className={cn(
          // On a narrow screen the row scrolls sideways instead of overflowing.
          "z-50 max-w-[calc(100vw-16px)] overflow-x-auto rounded-lg border border-border bg-popover p-1 shadow-md",
          className,
        )}
      >
        {/* React handlers on our own element: BubbleMenu re-wraps native events. */}
        <div
          role="toolbar"
          aria-label={label}
          aria-orientation="horizontal"
          ref={attachToolbar}
          onKeyDown={onToolbarKeyDown}
          onFocus={onToolbarFocus}
          className="flex items-center gap-0.5 [&>*]:shrink-0"
        >
          {mounted ? children : null}
        </div>
      </BubbleMenu>
    </EditorContext.Provider>
  );
}

/**
 * Floating toolbar shown on text selection. Pass `children` to replace the
 * default controls, or `items` / `filter` to reorder and drop the built-ins.
 */
function FormattingToolbarView({
  editor,
  onAskAI,
  shouldShow,
  className,
  children,
  items,
  filter,
}: FormattingToolbarProps) {
  return (
    <FormattingToolbarRoot editor={editor} shouldShow={shouldShow} className={className}>
      {children ?? <ToolbarItems items={items} filter={filter} onAskAI={onAskAI} />}
    </FormattingToolbarRoot>
  );
}

export const FormattingToolbar = Object.assign(FormattingToolbarView, {
  Root: FormattingToolbarRoot,
  MarkToggle,
  AlignToggle,
  Align: AlignToggle,
  ColorPicker,
  Color: ColorPicker,
  HighlightPicker,
  Highlight: HighlightPicker,
  LinkPopover,
  Link: LinkPopover,
  AskAIButton,
  AskAI: AskAIButton,
  Separator: ToolbarSeparator,
  Button: ToolbarButton,
  Bold: BoldButton,
  Italic: ItalicButton,
  Underline: UnderlineButton,
  Strike: StrikeButton,
  Code: CodeButton,
  Subscript: SubscriptButton,
  Superscript: SuperscriptButton,
  TurnInto: TurnIntoButton,
  Comment: CommentButton,
});
