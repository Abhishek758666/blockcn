/* oxlint-disable react/only-export-components -- compound component and menu-item helpers */
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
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
  getTopLevelBlockAt,
  mergeTurnIntoItems,
  type TopLevelBlock,
  type TurnIntoItem,
} from "@/editor-core/commands/blockCommands";
import { insertParagraphAndOpenSlash } from "@/editor-core/commands/editorCommands";
import { isEditorLocked } from "@/editor-core/lock/EditorLock";
import { EditorContext, useEditorContext } from "@/editor-core/context";
import { useMessages } from "@/editor-core/i18n/context";
import { useDirection, type TextDirection } from "@/editor-core/direction";
import {
  defaultSideMenuItems,
  SideMenuBlockContext,
  type SideMenuItem,
} from "@/components/editor/sideMenuItems";

export { defaultSideMenuItems, useSideMenuBlock, type SideMenuItem } from "@/components/editor/sideMenuItems";

/** The handle sits on the start side of the block: left in LTR, right in RTL. */
export function sideMenuPlacement(dir: TextDirection): "left-start" | "right-start" {
  return dir === "rtl" ? "right-start" : "left-start";
}

const COMPUTE_POSITION = {
  ltr: { placement: sideMenuPlacement("ltr"), strategy: "absolute" as const },
  rtl: { placement: sideMenuPlacement("rtl"), strategy: "absolute" as const },
};

interface SideMenuProps {
  /** Overrides the editor from context. */
  editor?: Editor;
  /** Extra turn-into actions used by the default menu. An item with the same id replaces a core one. */
  turnInto?: TurnIntoItem[];
  /** Replaces the default block dropdown items. */
  menuItems?: SideMenuItem[] | ((editor: Editor, block: TopLevelBlock | null) => SideMenuItem[]);
  /** Replaces the dropdown contents. Use `useSideMenuBlock` to read the hovered block. */
  children?: ReactNode;
  /** Replaces the + button. Defaults to a new paragraph with the slash menu open. */
  onAdd?: (editor: Editor, block: TopLevelBlock) => void;
}

function SideMenuEntries({
  items,
  editor,
  block,
}: {
  items: SideMenuItem[];
  editor: Editor;
  block: TopLevelBlock | null;
}) {
  const messages = useMessages(editor);
  const visible = items.filter((item) => item.when?.(editor, block) ?? true);
  return visible.map((item, index) => {
    const Icon = item.icon;
    const label = item.localize?.(messages) ?? item.label;
    return (
      <Fragment key={item.id}>
        {item.separatorBefore && index > 0 ? <DropdownMenuSeparator /> : null}
        {item.items ? (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{label}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <SideMenuEntries items={item.items} editor={editor} block={block} />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        ) : (
          <DropdownMenuItem
            variant={item.variant}
            aria-current={item.isActive?.(editor) ? "true" : undefined}
            onClick={() => block && item.onSelect?.(editor, block)}
          >
            {Icon ? <Icon /> : null}
            {label}
          </DropdownMenuItem>
        )}
      </Fragment>
    );
  });
}

/**
 * Block chrome on the left of the hovered node: TipTap DragHandle owns
 * positioning + HTML5 drag-reorder; we only render + / grip / block menu.
 * Hidden entirely while the editor is locked (e.g. pending AI content).
 */
function SideMenuView({ editor: editorProp, turnInto, menuItems, children, onAdd }: SideMenuProps) {
  const editor = useEditorContext(editorProp);
  const locked = useEditorState({
    editor,
    selector: ({ editor: current }) => isEditorLocked(current),
  });
  if (locked) return null;
  return (
    <EditorContext.Provider value={{ editor }}>
      <SideMenuHandle editor={editor} turnInto={turnInto} menuItems={menuItems} onAdd={onAdd}>
        {children}
      </SideMenuHandle>
    </EditorContext.Provider>
  );
}

function SideMenuHandle({
  editor,
  turnInto,
  menuItems,
  children,
  onAdd,
}: {
  editor: Editor;
  turnInto?: TurnIntoItem[];
  menuItems?: SideMenuProps["menuItems"];
  children?: ReactNode;
  onAdd?: SideMenuProps["onAdd"];
}) {
  const messages = useMessages(editor);
  const dir = useDirection(editor);
  const [current, setCurrent] = useState<TopLevelBlock | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRequest = useEditorState({
    editor,
    selector: ({ editor: currentEditor }) => currentEditor.storage.editorCommands?.blockMenuRequest ?? 0,
  });
  const seenMenu = useRef(menuRequest);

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

  const setMenuOpenLocked = useCallback((open: boolean) => {
    setMenuOpen(open);
    editor.commands.setMeta("lockDragHandle", open);
  }, [editor]);

  useEffect(() => {
    if (menuRequest === seenMenu.current) return;
    seenMenu.current = menuRequest;
    const block = getTopLevelBlockAt(editor.view, editor.state.selection.from);
    if (!block) return;
    setCurrent(block);
    revealBlockHandle(editor, block);
    setMenuOpenLocked(true);
  }, [editor, menuRequest, setMenuOpenLocked]);

  const registered = editor.storage.editorCommands?.turnInto ?? [];
  const items =
    typeof menuItems === "function"
      ? menuItems(editor, current)
      : (menuItems ?? defaultSideMenuItems({ turnInto: mergeTurnIntoItems(registered, turnInto ?? []) }));

  return (
    <SideMenuBlockContext.Provider value={current}>
      <DragHandle
        editor={editor}
        className="drag-handle pe-1"
        computePositionConfig={COMPUTE_POSITION[dir]}
        onNodeChange={onNodeChange}
      >
        <div className="flex items-start">
          <button
            type="button"
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            className="cursor-pointer flex items-center justify-center active:cursor-grabbing h-6 w-6 hover:bg-muted rounded-sm"
            onClick={() => current && (onAdd ?? insertParagraphAndOpenSlash)(editor, current)}
            aria-label={messages.sideMenu.insertBelow}
          >
            <Plus className="size-4" />
          </button>

          <div>
            <button
              type="button"
              className="cursor-grab flex items-center justify-center active:cursor-grabbing h-6 w-6 hover:bg-muted rounded-sm"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={messages.sideMenu.openMenu}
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
                {children ?? <SideMenuEntries items={items} editor={editor} block={current} />}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </DragHandle>
    </SideMenuBlockContext.Provider>
  );
}

function revealBlockHandle(editor: Editor, block: TopLevelBlock) {
  const dom = editor.view.nodeDOM(block.pos);
  const handle = editor.view.dom.parentElement?.querySelector<HTMLElement>(".drag-handle");
  if (!(dom instanceof HTMLElement) || !handle) return;
  const rect = dom.getBoundingClientRect();
  const parent = handle.offsetParent instanceof HTMLElement ? handle.offsetParent : handle.parentElement;
  const parentRect = parent?.getBoundingClientRect();
  handle.style.visibility = "";
  handle.style.pointerEvents = "auto";
  handle.style.position = "absolute";
  if (parentRect) {
    handle.style.top = `${rect.top - parentRect.top}px`;
    handle.style.left = `${rect.left - parentRect.left - handle.offsetWidth - 8}px`;
  }
}

export const SideMenu = SideMenuView;
