/* oxlint-disable react/only-export-components -- compound component */
import type { Editor } from "@tiptap/core";
import type { ReactNode } from "react";
import { useMessages } from "../../components/editor/messagesContext";
import { popupSize } from "../../editor-core/popup";
import { BubbleMenu } from "@tiptap/react/menus";
import { EditorContext, useEditorContext } from "../../components/editor/editorContext";
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpAZ,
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
  type LucideIcon,
} from "lucide-react";
import { useRovingToolbar } from "./useRovingToolbar";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { tableCellBackgrounds } from "./tableExtensions";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export type TableToolbarItemId =
  | "addColumn"
  | "deleteColumn"
  | "addRow"
  | "deleteRow"
  | "deleteTable"
  | "mergeCells"
  | "splitCell"
  | "headerRow"
  | "headerColumn"
  | "moveColumnStart"
  | "moveColumnEnd"
  | "moveRowUp"
  | "moveRowDown"
  | "sortAscending"
  | "sortDescending"
  | "cellBackground"
  | "clearBackground"
  | "separator";

const DEFAULT_ITEMS: readonly TableToolbarItemId[] = [
  "addColumn",
  "deleteColumn",
  "separator",
  "addRow",
  "deleteRow",
  "separator",
  "deleteTable",
  "separator",
  "mergeCells",
  "splitCell",
  "headerRow",
  "headerColumn",
  "separator",
  "moveColumnStart",
  "moveColumnEnd",
  "moveRowUp",
  "moveRowDown",
  "sortAscending",
  "sortDescending",
  "separator",
  "cellBackground",
  "clearBackground",
];

interface TableToolbarProps {
  /** Overrides the editor from context. */
  editor?: Editor;
  /** Replaces the default controls. They stay inside the roving toolbar. */
  children?: ReactNode;
  /** Order and subset of the default controls. Ignored when `children` is set. */
  items?: readonly TableToolbarItemId[];
  /** Drops ids from `items`, or from the defaults when `items` is omitted. */
  filter?: (id: TableToolbarItemId) => boolean;
}

function ToolbarButton({
  label,
  onClick,
  children,
  disabled,
  isActive,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  isActive?: boolean;
}) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          type="button"
          disabled={disabled}
          aria-pressed={isActive}
          className={cn(buttonVariants({ size: "sm", variant: "ghost" }), "size-8 p-0")}
          aria-label={label}
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClick}
        >
          {children}
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function IconButton({ icon: Icon, label, command, muted, mirror }: { icon: LucideIcon; label: string; command: () => void; muted?: boolean; mirror?: boolean }) {
  return (
    <ToolbarButton label={label} onClick={command}>
      <Icon className={cn("size-4", muted && "opacity-40", mirror && "rtl:-scale-x-100")} />
    </ToolbarButton>
  );
}

function TableControls({ items, filter }: { items?: readonly TableToolbarItemId[]; filter?: (id: TableToolbarItemId) => boolean }) {
  const editor = useEditorContext();
  const messages = useMessages(editor).table;
  const backgrounds = tableCellBackgrounds(editor);
  const run = (command: () => boolean) => {
    command();
  };
  const available = (id: TableToolbarItemId) =>
    id === "cellBackground" || id === "clearBackground" ? backgrounds : true;
  const source = items ?? DEFAULT_ITEMS;
  const ids = (filter ? source.filter((id) => filter(id)) : source).filter(available);
  const collapsed: TableToolbarItemId[] = [];
  for (const id of ids) {
    if (id === "separator" && (collapsed.length === 0 || collapsed.at(-1) === "separator")) continue;
    collapsed.push(id);
  }
  if (collapsed.at(-1) === "separator") collapsed.pop();

  const control = (id: TableToolbarItemId) => {
    if (id === "separator") return <Separator orientation="vertical" className="mx-0.5 h-5" />;
    if (id === "addColumn") return <IconButton icon={BetweenVerticalEnd} label={messages.addColumn} command={() => editor.chain().focus().addColumnAfter().run()} />;
    if (id === "deleteColumn") return <IconButton icon={Columns2} label={messages.deleteColumn} command={() => editor.chain().focus().deleteColumn().run()} />;
    if (id === "addRow") return <IconButton icon={BetweenHorizontalEnd} label={messages.addRow} command={() => editor.chain().focus().addRowAfter().run()} />;
    if (id === "deleteRow") return <IconButton icon={Rows2} label={messages.deleteRow} command={() => editor.chain().focus().deleteRow().run()} />;
    if (id === "deleteTable") return <IconButton icon={Trash2} label={messages.deleteTable} command={() => editor.chain().focus().deleteTable().run()} />;
    if (id === "mergeCells") return <IconButton icon={TableCellsMerge} label={messages.mergeCells} command={() => run(() => editor.chain().focus().mergeCells().run())} />;
    if (id === "splitCell") return <IconButton icon={SquareSplitHorizontal} label={messages.splitCell} command={() => run(() => editor.chain().focus().splitCell().run())} />;
    if (id === "headerRow") return <IconButton icon={PanelTop} label={messages.headerRow} command={() => run(() => editor.chain().focus().toggleHeaderRow().run())} />;
    if (id === "headerColumn") return <IconButton icon={PanelLeft} label={messages.headerColumn} command={() => run(() => editor.chain().focus().toggleHeaderColumn().run())} />;
    if (id === "moveColumnStart") {
      return (
        <IconButton
          icon={ArrowLeft}
          mirror
          label={messages.moveColumnStart}
          command={() => run(() => editor.chain().focus().nudgeTableColumn(-1).run())}
        />
      );
    }
    if (id === "moveColumnEnd") {
      return (
        <IconButton
          icon={ArrowRight}
          mirror
          label={messages.moveColumnEnd}
          command={() => run(() => editor.chain().focus().nudgeTableColumn(1).run())}
        />
      );
    }
    if (id === "moveRowUp") return <IconButton icon={ArrowUp} label={messages.moveRowUp} command={() => run(() => editor.chain().focus().nudgeTableRow(-1).run())} />;
    if (id === "moveRowDown") return <IconButton icon={ArrowDown} label={messages.moveRowDown} command={() => run(() => editor.chain().focus().nudgeTableRow(1).run())} />;
    if (id === "sortAscending") return <IconButton icon={ArrowUpAZ} label={messages.sortAscending} command={() => run(() => editor.chain().focus().sortTableColumn("asc").run())} />;
    if (id === "sortDescending") return <IconButton icon={ArrowDownAZ} label={messages.sortDescending} command={() => run(() => editor.chain().focus().sortTableColumn("desc").run())} />;
    if (id === "cellBackground") {
      return (
        <IconButton
          icon={Paintbrush}
          label={messages.cellBackground}
          command={() => run(() => editor.chain().focus().setCellAttribute("backgroundColor", "var(--blockcn-highlight-yellow)").run())}
        />
      );
    }
    return (
      <IconButton
        icon={Paintbrush}
        label={messages.clearBackground}
        muted
        command={() => run(() => editor.chain().focus().setCellAttribute("backgroundColor", null).run())}
      />
    );
  };

  return collapsed.map((id, index) => <span key={`${id}-${index}`} className="contents">{control(id)}</span>);
}

/**
 * Floating controls shown while the caret is inside a table.
 * Reads the editor from `Editor` context unless `editor` is passed.
 */
function TableToolbarView({ editor, children, items, filter }: TableToolbarProps = {}) {
  const current = useEditorContext(editor);
  const messages = useMessages(current).table;
  const toolbar = useRovingToolbar(current);
  return (
    <EditorContext.Provider value={{ editor: current }}>
      <BubbleMenu
        editor={current}
        options={{ placement: "top", shift: { padding: 8 }, size: popupSize }}
        shouldShow={({ editor: active }) =>
          active.isEditable && !isEditorLocked(active) && active.isActive("table")
        }
        className="z-50"
      >
        <div
          role="toolbar"
          aria-label={messages.label}
          className="flex max-w-[calc(100vw-16px)] items-center gap-0.5 overflow-x-auto rounded-lg border border-border bg-popover p-1 shadow-md"
          ref={toolbar.ref}
          onKeyDown={toolbar.onKeyDown}
          onFocus={toolbar.onFocus}
        >
          {children ?? <TableControls items={items} filter={filter} />}
        </div>
      </BubbleMenu>
    </EditorContext.Provider>
  );
}

function named(id: TableToolbarItemId) {
  return function NamedTableButton() {
    return <TableControls items={[id]} />;
  };
}

export const TableToolbar = Object.assign(TableToolbarView, {
  Button: ToolbarButton,
  Separator: () => <Separator orientation="vertical" className="mx-0.5 h-5" />,
  AddColumn: named("addColumn"),
  DeleteColumn: named("deleteColumn"),
  AddRow: named("addRow"),
  DeleteRow: named("deleteRow"),
  DeleteTable: named("deleteTable"),
  MergeCells: named("mergeCells"),
  SplitCell: named("splitCell"),
  HeaderRow: named("headerRow"),
  HeaderColumn: named("headerColumn"),
  MoveColumnStart: named("moveColumnStart"),
  MoveColumnEnd: named("moveColumnEnd"),
  MoveRowUp: named("moveRowUp"),
  MoveRowDown: named("moveRowDown"),
  SortAscending: named("sortAscending"),
  SortDescending: named("sortDescending"),
  CellBackground: named("cellBackground"),
  ClearBackground: named("clearBackground"),
});
