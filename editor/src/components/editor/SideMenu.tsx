/* oxlint-disable react/only-export-components -- compound component and menu-item helpers */
import { Fragment, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import type { DragHandleRule } from "@tiptap/extension-drag-handle";
import type { Node as PMNode } from "@tiptap/pm/model";
import { useEditorState } from "@tiptap/react";

const DragHandle = lazy(() => import("@tiptap/extension-drag-handle-react"));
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
} from "./ui/dropdown-menu";
import {
  getTopLevelBlockAt,
  mergeTurnIntoItems,
  type TopLevelBlock,
  type TurnIntoItem,
} from "../../editor-core/commands/blockCommands";
import { insertParagraphAndOpenSlash } from "../../editor-core/commands/editorCommands";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { EditorContext, useEditorContext } from "../../editor-core/context";
import { DEFAULT_SHORTCUTS, formatShortcut } from "../../editor-core/commands/shortcuts";
import { useMessages } from "../../editor-core/i18n/context";
import { useDirection, type TextDirection } from "../../editor-core/direction";
import { focusEditorOnClose } from "./useRovingToolbar";
import {
  defaultSideMenuItems,
  resolveSideMenuItems,
  SideMenuBlockContext,
  type SideMenuItem,
} from "./sideMenuItems";
import { extendBlockSelectionTo } from "../../editor-core/selection/multiBlock";

export { defaultSideMenuItems, resolveSideMenuItems, useSideMenuBlock, type SideMenuItem } from "./sideMenuItems";

/** The handle sits on the start side of the block: left in LTR, right in RTL. */
export function sideMenuPlacement(dir: TextDirection): "left-start" | "right-start" {
  return dir === "rtl" ? "right-start" : "left-start";
}

const COMPUTE_POSITION = {
  ltr: { placement: sideMenuPlacement("ltr"), strategy: "absolute" as const },
  rtl: { placement: sideMenuPlacement("rtl"), strategy: "absolute" as const },
};

const LIST_TAGS = new Set(["UL", "OL"]);

/** The outermost list around an item, so nested items share that list's gutter. */
export function outermostList(item: HTMLElement): HTMLElement | null {
  const parent = item.parentElement;
  if (!parent || !LIST_TAGS.has(parent.tagName)) return null;
  let list = parent;
  while (
    list.parentElement?.tagName === "LI" &&
    list.parentElement.parentElement &&
    LIST_TAGS.has(list.parentElement.parentElement.tagName)
  ) {
    list = list.parentElement.parentElement;
  }
  return list;
}

/**
 * Widen a list item out to its list. The marker sits in the list padding,
 * and the item box starts inward of every other block.
 */
export function listItemReferenceRect(item: DOMRect, list: DOMRect, dir: TextDirection): DOMRect {
  if (dir === "rtl") {
    return new DOMRect(item.left, item.top, Math.max(0, list.right - item.left), item.height);
  }
  return new DOMRect(list.left, item.top, Math.max(0, item.right - list.left), item.height);
}

function listItemVirtualElement(editor: Editor, node: PMNode, pos: number, dir: TextDirection) {
  if (node.type.name !== "listItem" && node.type.name !== "taskItem") return null;
  const dom = editor.view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement)) return null;
  const list = outermostList(dom);
  if (!list) return null;
  return {
    getBoundingClientRect: () => listItemReferenceRect(dom.getBoundingClientRect(), list.getBoundingClientRect(), dir),
  };
}

/**
 * A quote is one block. The paragraph inside it is not its own drag target,
 * so hovering the quote text and the quote padding use the same handle.
 */
export const quoteParagraphRule: DragHandleRule = {
  id: "quoteParagraph",
  evaluate: ({ node, parent }) =>
    parent?.type.name === "blockquote" && node.type.name === "paragraph" ? 1000 : 0,
};

interface SideMenuProps {
  /** Overrides the editor from context. */
  editor?: Editor;
  /** Extra turn-into actions used by the default menu. An item with the same id replaces a core one. */
  turnInto?: TurnIntoItem[];
  /** Replaces the default block dropdown items. */
  menuItems?: SideMenuItem[] | ((editor: Editor, block: TopLevelBlock | null) => SideMenuItem[]);
  /** Order and subset of the menu item ids. Ignored when `children` is set. */
  items?: readonly string[];
  /** Drops items from `items`, or from the defaults when `items` is omitted. */
  filterItems?: (item: SideMenuItem, editor: Editor, block: TopLevelBlock | null) => boolean;
  /** Replaces one row. Return `undefined` to keep the default row. */
  renderItem?: (item: SideMenuItem, editor: Editor, block: TopLevelBlock | null) => ReactNode | undefined;
  /** Replaces the dropdown contents. Use `useSideMenuBlock` to read the hovered block. */
  children?: ReactNode;
  /** Replaces the + button. Defaults to a new paragraph with the slash menu open. */
  onAdd?: (editor: Editor, block: TopLevelBlock) => void;
}

function SideMenuEntries({
  items,
  editor,
  block,
  renderItem,
}: {
  items: SideMenuItem[];
  editor: Editor;
  block: TopLevelBlock | null;
  renderItem?: SideMenuProps["renderItem"];
}) {
  const messages = useMessages(editor);
  const visible = items.filter((item) => item.when?.(editor, block) ?? true);
  return visible.map((item, index) => {
    const custom = renderItem?.(item, editor, block);
    if (custom !== undefined) {
      return <Fragment key={item.id}>{custom}</Fragment>;
    }
    const Icon = item.icon;
    const label = item.localize?.(messages) ?? item.label;
    const binding = item.shortcutId
      ? (editor.storage.editorCommands?.shortcuts?.[item.shortcutId] ?? DEFAULT_SHORTCUTS[item.shortcutId])
      : undefined;
    const shortcut = formatShortcut(binding);
    return (
      <Fragment key={item.id}>
        {item.separatorBefore && index > 0 ? <DropdownMenuSeparator /> : null}
        {item.items ? (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{label}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <SideMenuEntries items={item.items} editor={editor} block={block} renderItem={renderItem} />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        ) : (
          <DropdownMenuItem
            variant={item.variant}
            disabled={item.disabled?.(editor, block) ?? false}
            aria-current={item.isActive?.(editor) ? "true" : undefined}
            onClick={() => block && item.onSelect?.(editor, block)}
          >
            {Icon ? <Icon /> : null}
            {label}
            {shortcut ? (
              <span className="ms-auto text-xs text-muted-foreground" data-i18n-ignore="" translate="no">
                {shortcut}
              </span>
            ) : null}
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
function SideMenuView({ editor: editorProp, turnInto, menuItems, items, filterItems, renderItem, children, onAdd }: SideMenuProps) {
  const editor = useEditorContext(editorProp);
  const locked = useEditorState({
    editor,
    selector: ({ editor: current }) => isEditorLocked(current),
  });
  const touch = useCoarsePointer();
  if (locked) return null;
  return (
    <EditorContext.Provider value={{ editor }}>
      <SideMenuHandle editor={editor} turnInto={turnInto} menuItems={menuItems} items={items} filterItems={filterItems} renderItem={renderItem} onAdd={onAdd} touch={touch}>
        {children}
      </SideMenuHandle>
    </EditorContext.Provider>
  );
}

/** True on touch-first devices (`pointer: coarse`), updating if that changes. */
export function useCoarsePointer(): boolean {
  const query = "(pointer: coarse)";
  const [coarse, setCoarse] = useState(
    () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const list = window.matchMedia(query);
    const update = () => setCoarse(list.matches);
    update();
    list.addEventListener?.("change", update);
    return () => list.removeEventListener?.("change", update);
  }, []);
  return coarse;
}

function SideMenuHandle({
  editor,
  turnInto,
  menuItems,
  items: itemIds,
  filterItems,
  renderItem,
  children,
  onAdd,
  touch,
}: {
  editor: Editor;
  turnInto?: TurnIntoItem[];
  menuItems?: SideMenuProps["menuItems"];
  items?: readonly string[];
  filterItems?: SideMenuProps["filterItems"];
  renderItem?: SideMenuProps["renderItem"];
  children?: ReactNode;
  onAdd?: SideMenuProps["onAdd"];
  touch: boolean;
}) {
  const dir = useDirection(editor);
  const [hovered, setHovered] = useState<TopLevelBlock | null>(null);
  const hoveredNode = useRef<{ node: PMNode; pos: number } | null>(null);
  const gutterFor = useRef<(node: PMNode, pos: number) => ReturnType<typeof listItemVirtualElement>>(() => null);
  gutterFor.current = (node, pos) => listItemVirtualElement(editor, node, pos, dir);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRequest = useEditorState({
    editor,
    selector: ({ editor: currentEditor }) => currentEditor.storage.editorCommands?.blockMenuRequest ?? 0,
  });
  const seenMenu = useRef(menuRequest);
  // On touch there is no hover: the handle follows the block with the caret.
  const caretBlock = useEditorState({
    editor,
    selector: ({ editor: currentEditor }) =>
      touch ? getTopLevelBlockAt(currentEditor.view, currentEditor.state.selection.from) : null,
    equalityFn: (a, b) => a?.pos === b?.pos && a?.node === b?.node,
  });
  const current = touch ? caretBlock : hovered;

  const onNodeChange = useCallback(
    ({ node, pos }: { node: PMNode | null; pos: number }) => {
      hoveredNode.current = node ? { node, pos } : null;
      if (!node) {
        setHovered(null);
        return;
      }
      setHovered({ node, pos, end: pos + node.nodeSize });
    },
    [],
  );

  const getReferencedVirtualElement = useCallback(() => {
    const current = hoveredNode.current;
    if (!current) return null;
    return gutterFor.current(current.node, current.pos);
  }, []);

  const setMenuOpenLocked = useCallback((open: boolean) => {
    setMenuOpen(open);
    editor.commands.setMeta("lockDragHandle", open);
  }, [editor]);

  useEffect(() => {
    if (menuRequest === seenMenu.current) return;
    seenMenu.current = menuRequest;
    const block = getTopLevelBlockAt(editor.view, editor.state.selection.from);
    if (!block) return;
    setHovered(block);
    if (!touch) revealBlockHandle(editor, block, dir);
    setMenuOpenLocked(true);
  }, [editor, menuRequest, setMenuOpenLocked, touch, dir]);

  const registered = editor.storage.editorCommands?.turnInto ?? [];
  const source =
    typeof menuItems === "function"
      ? menuItems(editor, current)
      : (menuItems ?? defaultSideMenuItems({ turnInto: mergeTurnIntoItems(registered, turnInto ?? []) }));
  const items = resolveSideMenuItems(source, { items: itemIds, filterItems, editor, block: current });

  const controls = (
    <SideMenuControls
      editor={editor}
      block={current}
      items={items}
      onAdd={onAdd}
      menuOpen={menuOpen}
      setMenuOpen={setMenuOpenLocked}
      touch={touch}
      dir={dir}
      renderItem={renderItem}
    >
      {children}
    </SideMenuControls>
  );

  return (
    <SideMenuBlockContext.Provider value={current}>
      {touch ? (
        <TouchHandle editor={editor} block={current} dir={dir}>
          {controls}
        </TouchHandle>
      ) : (
        <Suspense fallback={null}>
          <DragHandle
            editor={editor}
            nested={{ rules: [quoteParagraphRule] }}
            className="drag-handle pe-1"
            computePositionConfig={COMPUTE_POSITION[dir]}
            getReferencedVirtualElement={getReferencedVirtualElement}
            onNodeChange={onNodeChange}
          >
            {controls}
          </DragHandle>
        </Suspense>
      )}
    </SideMenuBlockContext.Provider>
  );
}

/** The + button, the grip/menu button and the block dropdown. */
function SideMenuControls({
  editor,
  block,
  items,
  onAdd,
  menuOpen,
  setMenuOpen,
  touch,
  dir,
  renderItem,
  children,
}: {
  editor: Editor;
  block: TopLevelBlock | null;
  items: SideMenuItem[];
  onAdd?: SideMenuProps["onAdd"];
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  touch: boolean;
  dir: TextDirection;
  renderItem?: SideMenuProps["renderItem"];
  children?: ReactNode;
}) {
  const messages = useMessages(editor);
  // 24px for a mouse; 44px (the minimum comfortable touch target) for touch.
  const size = touch ? "size-11" : "h-6 w-6";
  return (
    <div className="flex items-start">
      <button
        type="button"
        onMouseDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        className={`cursor-pointer flex items-center justify-center active:cursor-grabbing ${size} hover:bg-muted rounded-sm`}
        onClick={() => block && (onAdd ?? insertParagraphAndOpenSlash)(editor, block)}
        aria-label={messages.sideMenu.insertBelow}
      >
        <Plus className="size-4" />
      </button>

      <div>
        <button
          type="button"
          className={`${touch ? "cursor-pointer" : "cursor-grab"} flex items-center justify-center active:cursor-grabbing ${size} hover:bg-muted rounded-sm`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={messages.sideMenu.openMenu}
          onMouseDown={(event) => {
            if (!touch && !event.shiftKey) return;
            event.preventDefault();
          }}
          onClick={(event) => {
            if (event.shiftKey && block) {
              event.preventDefault();
              extendBlockSelectionTo(editor, block);
              return;
            }
            setMenuOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            setMenuOpen(true);
          }}
        >
          <GripVertical className="size-4" />
        </button>

        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger
            className="pointer-events-none absolute inset-0"
            tabIndex={-1}
            aria-hidden="true"
          />
          <DropdownMenuContent
            align="start"
            side={dir === "rtl" ? "left" : "right"}
            aria-label={messages.sideMenu.menu}
            onCloseAutoFocus={focusEditorOnClose(editor)}
          >
            {children ?? <SideMenuEntries items={items} editor={editor} block={block} renderItem={renderItem} />}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

/**
 * Touch handle: always shown, beside the block with the caret, in the
 * gutter on the start side. Positioned against `Editor.Frame`.
 */
function TouchHandle({
  editor,
  block,
  dir,
  children,
}: {
  editor: Editor;
  block: TopLevelBlock | null;
  dir: TextDirection;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const handle = ref.current;
    if (!handle || !block) return;
    const dom = editor.view.nodeDOM(block.pos);
    const frame = (editor.view.dom as HTMLElement).closest("[data-editor-frame]") ?? handle.offsetParent;
    if (!(dom instanceof HTMLElement) || !(frame instanceof HTMLElement)) return;
    const blockRect = dom.getBoundingClientRect();
    const frameRect = frame.getBoundingClientRect();
    handle.style.top = `${blockRect.top - frameRect.top}px`;
  }, [editor, block]);
  if (!block) return null;
  return (
    <div
      ref={ref}
      className="drag-handle drag-handle-touch absolute start-0 z-10"
      data-touch=""
      dir={dir}
    >
      {children}
    </div>
  );
}

function revealBlockHandle(editor: Editor, block: TopLevelBlock, dir: TextDirection) {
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
    // On the start side of the block: left of it in LTR, right of it in RTL.
    if (dir === "rtl") handle.style.left = `${rect.right - parentRect.left + 8}px`;
    else handle.style.left = `${rect.left - parentRect.left - handle.offsetWidth - 8}px`;
  }
}

export const SideMenu = SideMenuView;
