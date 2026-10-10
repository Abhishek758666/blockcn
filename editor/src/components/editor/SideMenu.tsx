import { useCallback, useState } from "react";
import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { useEditorState } from "@tiptap/react";
import DragHandle from "@tiptap/extension-drag-handle-react";
import { GripVertical, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/editor/ui/dropdown-menu";
import {
  deleteBlock,
  duplicateBlock,
  insertParagraphAfter,
  turnBlockInto,
  TURN_INTO_TYPES,
  type TopLevelBlock,
} from "@/editor-core/commands/blockCommands";
import { BLOCK_TYPE_META } from "@/editor-core/schema/types";
import { isEditorLocked } from "@/editor-core/lock/EditorLock";
import {
  isOutlineBlock,
  readOutlineRole,
  setBlockOutline,
} from "@/editor-core/outline/OutlineRole";

interface SideMenuProps {
  editor: Editor;
}

const COMPUTE_POSITION = {
  placement: "left-start" as const,
  strategy: "absolute" as const,
};

/**
 * Block chrome on the left of the hovered node: TipTap DragHandle owns
 * positioning + HTML5 drag-reorder; we only render + / grip / block menu.
 * Hidden entirely while the editor is locked (e.g. pending AI content).
 */
export function SideMenu({ editor }: SideMenuProps) {
  const locked = useEditorState({
    editor,
    selector: ({ editor: current }) => isEditorLocked(current),
  });
  if (locked) return null;
  return <SideMenuHandle editor={editor} />;
}

function SideMenuHandle({ editor }: SideMenuProps) {
  const [current, setCurrent] = useState<TopLevelBlock | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const onNodeChange = useCallback(
    ({ node, pos }: { node: PMNode | null; pos: number }) => {
      if (!node) {
        setCurrent(null);
        return;
      }
      setCurrent({ node, pos, end: pos + node.nodeSize });
    },
    [],
  );

  const setMenuOpenLocked = (open: boolean) => {
    setMenuOpen(open);
    editor.commands.setMeta("lockDragHandle", open);
  };

  const canPin = current != null && isOutlineBlock(current.node);
  const isPinned = current != null && readOutlineRole(current.node) != null;

  return (
    <DragHandle
      editor={editor}
      className="drag-handle pr-1"
      computePositionConfig={COMPUTE_POSITION}
      onNodeChange={onNodeChange}
    >
      <div className="flex items-start">
        <button
          type="button"
          // size={"xs"}
          // variant={"ghost"}
          onMouseDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          className="cursor-pointer flex items-center justify-center active:cursor-grabbing h-6 w-6 hover:bg-muted rounded-sm"
          onClick={() => current && insertParagraphAfter(editor, current)}
          aria-label="Insert block below"
        >
          <Plus className="size-4" />
        </button>

        <div className="">
          <button
            type="button"
            className="cursor-grab flex items-center justify-center active:cursor-grabbing h-6 w-6 hover:bg-muted rounded-sm"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Open block menu / drag to reorder"
            onClick={() => setMenuOpenLocked(true)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              setMenuOpenLocked(true);
            }}
          >
            <GripVertical className="size-4" />
          </button>

          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpenLocked}>
            <DropdownMenuTrigger
              className="pointer-events-none absolute inset-0"
              tabIndex={-1}
              aria-hidden="true"
            />
            <DropdownMenuContent align="start" side="right">
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Turn into</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {TURN_INTO_TYPES.map((type) => (
                    <DropdownMenuItem
                      key={type}
                      onClick={() =>
                        current && turnBlockInto(editor, current, type)
                      }
                    >
                      {BLOCK_TYPE_META[type].label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem
                onClick={() => current && duplicateBlock(editor, current)}
              >
                Duplicate
              </DropdownMenuItem>
              {canPin && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() =>
                      current && setBlockOutline(editor, current, "section")
                    }
                  >
                    Add as section
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() =>
                      current && setBlockOutline(editor, current, "item")
                    }
                  >
                    Add as subsection
                  </DropdownMenuItem>
                  {isPinned && (
                    <DropdownMenuItem
                      onClick={() =>
                        current && setBlockOutline(editor, current, null)
                      }
                    >
                      Remove from outline
                    </DropdownMenuItem>
                  )}
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => current && deleteBlock(editor, current)}
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </DragHandle>
  );
}
