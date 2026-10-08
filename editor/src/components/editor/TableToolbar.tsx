import type { Editor } from "@tiptap/core";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  BetweenHorizontalEnd,
  BetweenVerticalEnd,
  Columns2,
  Rows2,
  Trash2,
} from "lucide-react";
import { buttonVariants } from "@/components/editor/ui/button";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/editor/ui/separator";
import { isEditorLocked } from "@/editor-core/lock/EditorLock";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/editor/ui/tooltip";

interface TableToolbarProps {
  editor: Editor;
}

/**
 * Floating controls shown while the caret is inside a table.
 */
export function TableToolbar({ editor }: TableToolbarProps) {
  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: "top" }}
      shouldShow={({ editor: current }) =>
        current.isEditable && !isEditorLocked(current) && current.isActive("table")
      }
      className="flex items-center gap-0.5 rounded-lg border border-border bg-popover p-1 shadow-md"
    >
      <ToolbarButton
        label="Add column"
        onClick={() => editor.chain().focus().addColumnAfter().run()}
      >
        <BetweenVerticalEnd className="size-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Delete column"
        onClick={() => editor.chain().focus().deleteColumn().run()}
      >
        <Columns2 className="size-4" />
      </ToolbarButton>

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      <ToolbarButton
        label="Add row"
        onClick={() => editor.chain().focus().addRowAfter().run()}
      >
        <BetweenHorizontalEnd className="size-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Delete row"
        onClick={() => editor.chain().focus().deleteRow().run()}
      >
        <Rows2 className="size-4" />
      </ToolbarButton>

      <Separator orientation="vertical" className="mx-0.5 h-5" />

      <ToolbarButton
        label="Delete table"
        onClick={() => editor.chain().focus().deleteTable().run()}
      >
        <Trash2 className="size-4" />
      </ToolbarButton>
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
