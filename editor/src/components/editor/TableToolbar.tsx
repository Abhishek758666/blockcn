import type { Editor } from "@tiptap/core";
import { useMessages } from "../../editor-core/i18n/context";
import { popupSize } from "../../editor-core/popup";
import { BubbleMenu } from "@tiptap/react/menus";
import { useEditorContext } from "../../editor-core/context";
import {
  BetweenHorizontalEnd,
  BetweenVerticalEnd,
  Columns2,
  Paintbrush,
  PanelLeft,
  PanelTop,
  Rows2,
  SquareSplitHorizontal,
  TableCellsMerge,
  Trash2,
} from "lucide-react";
import { useRovingToolbar } from "./useRovingToolbar";
import { buttonVariants } from "./ui/button";
import { cn } from "@/lib/utils";
import { Separator } from "./ui/separator";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { tableCellBackgrounds } from "./tableExtensions";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "./ui/tooltip";

interface TableToolbarProps {
  /** Overrides the editor from context. */
  editor?: Editor;
}

/**
 * Floating controls shown while the caret is inside a table.
 * Reads the editor from `Editor` context unless `editor` is passed.
 */
export function TableToolbar({ editor }: TableToolbarProps = {}) {
  const current = useEditorContext(editor);
  const messages = useMessages(current).table;
  const backgrounds = tableCellBackgrounds(current);
  const toolbar = useRovingToolbar(current);
  const run = (command: () => boolean) => {
    command();
  };
  return (
    <BubbleMenu
      editor={current}
      options={{ placement: "top", shift: { padding: 8 }, size: popupSize }}
      shouldShow={({ editor: current }) =>
        current.isEditable && !isEditorLocked(current) && current.isActive("table")
      }
    >
      <div
        role="toolbar"
        aria-label={messages.label}
        className="flex max-w-[calc(100vw-16px)] items-center gap-0.5 overflow-x-auto rounded-lg border border-border bg-popover p-1 shadow-md"
        ref={toolbar.ref}
        onKeyDown={toolbar.onKeyDown}
        onFocus={toolbar.onFocus}
      >
      <ToolbarButton
        label={messages.addColumn}
        onClick={() => current.chain().focus().addColumnAfter().run()}
      >
        <BetweenVerticalEnd className="size-4" />
      </ToolbarButton>
      <ToolbarButton
        label={messages.deleteColumn}
        onClick={() => current.chain().focus().deleteColumn().run()}
      >
        <Columns2 className="size-4" />
      </ToolbarButton>

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      <ToolbarButton
        label={messages.addRow}
        onClick={() => current.chain().focus().addRowAfter().run()}
      >
        <BetweenHorizontalEnd className="size-4" />
      </ToolbarButton>
      <ToolbarButton
        label={messages.deleteRow}
        onClick={() => current.chain().focus().deleteRow().run()}
      >
        <Rows2 className="size-4" />
      </ToolbarButton>

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      <ToolbarButton
        label={messages.deleteTable}
        onClick={() => current.chain().focus().deleteTable().run()}
      >
        <Trash2 className="size-4" />
      </ToolbarButton>

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      <ToolbarButton label={messages.mergeCells} onClick={() => run(() => current.chain().focus().mergeCells().run())}>
        <TableCellsMerge className="size-4" />
      </ToolbarButton>
      <ToolbarButton label={messages.splitCell} onClick={() => run(() => current.chain().focus().splitCell().run())}>
        <SquareSplitHorizontal className="size-4" />
      </ToolbarButton>
      <ToolbarButton label={messages.headerRow} onClick={() => run(() => current.chain().focus().toggleHeaderRow().run())}>
        <PanelTop className="size-4" />
      </ToolbarButton>
      <ToolbarButton label={messages.headerColumn} onClick={() => run(() => current.chain().focus().toggleHeaderColumn().run())}>
        <PanelLeft className="size-4" />
      </ToolbarButton>
      {backgrounds ? (
        <>
      <ToolbarButton
        label={messages.cellBackground}
        onClick={() => run(() => current.chain().focus().setCellAttribute("backgroundColor", "var(--blockcn-highlight-yellow)").run())}
      >
        <Paintbrush className="size-4" />
      </ToolbarButton>
      <ToolbarButton
        label={messages.clearBackground}
        onClick={() => run(() => current.chain().focus().setCellAttribute("backgroundColor", null).run())}
      >
        <Paintbrush className="size-4 opacity-40" />
      </ToolbarButton>
        </>
      ) : null}
      </div>
    </BubbleMenu>
  );
}

function ToolbarButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        className={cn(buttonVariants({ size: "sm", variant: "ghost" }), "size-8 p-0")}
        aria-label={label}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClick}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}
