"use client";

/* oxlint-disable react/only-export-components -- compound component and menu-item helpers */
import { Fragment, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import type { DragHandleRule } from "@tiptap/extension-drag-handle";
import type { Node as PMNode } from "@tiptap/pm/model";
import { useEditorState } from "@tiptap/react";

const DragHandle = lazy(() => import("@tiptap/extension-drag-handle-react"));
import { GripVertical, Plus } from "./icons";
import { BlockIconView } from "./coreIcons";
import {
  getTopLevelBlockAt,
  mergeTurnIntoItems,
  type TopLevelBlock,
  type TurnIntoItem,
} from "../../editor-core/commands/blockCommands";
import { insertParagraphAndOpenSlash } from "../../editor-core/commands/editorCommands";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { EditorContext, useEditorContext } from "../../components/editor/editorContext";
import { DEFAULT_SHORTCUTS } from "../../editor-core/commands/shortcuts";
import { ShortcutKeys } from "./ShortcutKeys";
import { useMessages } from "../../components/editor/messagesContext";
import type { TextDirection } from "../../editor-core/direction";
import { useDirection } from "./useDirection";
import {
  defaultSideMenuItems,
  resolveSideMenuItems,
  SideMenuBlockContext,
  type SideMenuItem,
} from "./sideMenuItems";
import { textBlockDrop } from "../../editor-core/drag/blockDrop";
import { boundaryClientY, dropBoundary, moveTopLevelBlocks } from "../../editor-core/drag/touchDrag";
import { TouchGrip } from "./touchDragHandle";
import { Menu, MenuItem, MenuSeparator, MenuSub, TriggerButton } from "./kit";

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
 * The list an item sits in. A nested item's handle goes beside its own list,
 * indented with it: under the parent's handle it would be unreachable, since
 * the pointer crosses the parent item on the way and the handle moves there.
 */
export function ownList(item: HTMLElement): HTMLElement | null {
  const parent = item.parentElement;
  return parent && LIST_TAGS.has(parent.tagName) ? parent : null;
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

/** Matches the 1.5rem start padding on a column after the first, until it can be measured. */
const COLUMN_HANDLE_INSET = 24;

/**
 * Shift a column handle in from the column's start edge so the grip sits on
 * that column's line. The rest of the handle hangs in the gap before it.
 * On a divider, the pointer is over the previous column and that column's
 * handle takes over. The first column has no start padding, so its inset is 0.
 */
export function columnHandleReferenceRect(base: DOMRect, dir: TextDirection, inset: number): DOMRect {
  if (inset <= 0) return base;
  if (dir === "rtl") return new DOMRect(base.left, base.top, Math.max(0, base.width - inset), base.height);
  return new DOMRect(base.left + inset, base.top, Math.max(0, base.width - inset), base.height);
}

function columnHandleInset(container: HTMLElement): number {
  if (!container.hasAttribute("data-column")) return 0;
  const block = container.querySelector<HTMLElement>("[data-node-view-content-react] > *");
  const padding = block ? Number.parseFloat(getComputedStyle(block).paddingInlineStart) : Number.NaN;
  return Number.isFinite(padding) ? padding : COLUMN_HANDLE_INSET;
}

function listItemVirtualElement(editor: Editor, node: PMNode, pos: number, dir: TextDirection) {
  if (node.type.name !== "listItem" && node.type.name !== "taskItem") return null;
  const dom = editor.view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement)) return null;
  const list = ownList(dom);
  if (!list) return null;
  return {
    getBoundingClientRect: () => listItemReferenceRect(dom.getBoundingClientRect(), list.getBoundingClientRect(), dir),
  };
}

// Keep the controls centered on the first line even when a heading wraps.
function blockHandleRect(dom: HTMLElement, handle: HTMLElement | null | undefined) {
  const rect = dom.getBoundingClientRect();
  if (!handle || !dom.matches("h1,h2,h3,h4,h5,h6")) return rect;
  const style = getComputedStyle(dom);
  const lineHeight = parseFloat(style.lineHeight);
  if (!Number.isFinite(lineHeight)) return rect;
  // In the editor font, capitals sit about a pixel above the line box center.
  const top = rect.top + parseFloat(style.paddingTop) + (lineHeight - handle.offsetHeight) / 2 - 1;
  return new DOMRect(rect.left, top, rect.width, rect.height);
}

/**
 * Pull a block inside a callout, toggle, or column out to that container's edge,
 * so its handle sits on the container. A column with start padding shifts the
 * handle in by that amount; with no gutter the handle stays on the edge.
 */
function containerGutterElement(editor: Editor, node: PMNode, pos: number, dir: TextDirection) {
  if (node.type.name === "callout" || node.type.name === "toggle" || node.type.name === "column" || node.type.name === "columns") return null;
  const dom = editor.view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement)) return null;
  const handle = node.type.name === "heading"
    ? editor.view.dom.parentElement?.querySelector<HTMLElement>(".drag-handle")
    : null;
  const container = dom.closest<HTMLElement>("[data-callout], [data-toggle], [data-column]");
  if (!container || container === dom) {
    if (node.type.name !== "heading") return null;
    return { getBoundingClientRect: () => blockHandleRect(dom, handle) };
  }
  const inset = columnHandleInset(container);
  return {
    getBoundingClientRect: () =>
      columnHandleReferenceRect(
        listItemReferenceRect(blockHandleRect(dom, handle), container.getBoundingClientRect(), dir),
        dir,
        inset,
      ),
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

/**
 * Blocks inside a table cell get no handle of their own. The table has row and
 * column grips, so hovering a cell hands the side handle to the table itself.
 */
export const tableContentRule: DragHandleRule = {
  id: "tableContent",
  evaluate: ({ $pos, depth }) => {
    for (let level = depth - 1; level > 0; level -= 1) {
      const name = $pos.node(level).type.name;
      if (name === "tableCell" || name === "tableHeader") return 1000;
    }
    return 0;
  },
};

/**
 * Blocks inside a callout get no handle of their own. Hovering anywhere in the
 * callout shows the callout's handle, as with a quote.
 */
export const calloutContentRule: DragHandleRule = {
  id: "calloutContent",
  evaluate: ({ $pos, depth }) => {
    for (let level = depth - 1; level > 0; level -= 1) {
      if ($pos.node(level).type.name === "callout") return 1000;
    }
    return 0;
  },
};

// Outside the text surface, use the same vertical block boundaries as touch.
function trackBlockDrop(editor: Editor, frame: HTMLElement) {
  const view = editor.view;
  const dom = view.dom;
  const doc = dom.ownerDocument;
  const line = doc.createElement("div");
  line.className = "notion-dropcursor prosemirror-dropcursor-block";
  line.style.cssText = "position:absolute;pointer-events:none;z-index:50;height:3px;background:var(--blockcn-drop-cursor)";
  const clear = () => line.remove();
  const show = (left: number, width: number, y: number) => {
    const bounds = frame.getBoundingClientRect();
    line.style.left = `${left - bounds.left}px`;
    line.style.width = `${width}px`;
    line.style.top = `${y - bounds.top - 1.5}px`;
    if (!line.isConnected) frame.append(line);
  };
  const track = (event: DragEvent) => {
    const slice = view.dragging?.slice;
    if (!view.dragging?.move || !slice?.content.firstChild?.isBlock || slice.openStart || slice.openEnd) return clear();
    if (!view.editable || isEditorLocked(view.state)) return clear();
    const { from, to, $from } = view.state.selection;

    const box = dom.getBoundingClientRect();
    const { clientX, clientY, target } = event;
    if (clientX >= box.left && clientX <= box.right) {
      if (event.type !== "dragover" || !(target instanceof Element) || !dom.contains(target)) return clear();
      const boundary = textBlockDrop(view, event, slice);
      if (boundary === undefined) return clear();
      event.preventDefault();
      event.stopPropagation();
      if (!line.isConnected) dom.dispatchEvent(new DragEvent("dragleave"));
      if (!boundary || (boundary.pos >= from && boundary.pos <= to)) return clear();
      return show(boundary.left, boundary.width, boundary.y);
    }
    if ($from.depth || to - from !== slice.content.size) return clear();
    if (!(target instanceof Element) || clientY < box.top || clientY > box.bottom) return clear();
    const otherFrame = target.closest("[data-editor-frame]");
    if (otherFrame && otherFrame !== frame) return clear();
    if (!dom.contains(target) && target.closest("input, textarea, button, a, [contenteditable=true], [role=dialog]")) return clear();

    // The gutter is part of the editor's hover area. Avoid a second native drop.
    event.preventDefault();
    if (event.type === "dragover") event.stopPropagation();
    if (!line.isConnected) dom.dispatchEvent(new DragEvent("dragleave"));
    const insert = dropBoundary(view, clientY, { start: from, end: to });
    if (event.type === "drop") {
      clear();
      view.dragging = null;
      if (insert == null || !view.state.doc.slice(from, to).content.eq(slice.content)) return;
      const blocks: TopLevelBlock[] = [];
      slice.content.forEach((node, offset) => {
        const pos = from + offset;
        blocks.push({ node, pos, end: pos + node.nodeSize });
      });
      if (moveTopLevelBlocks(editor, blocks, insert)) view.focus();
      return;
    }
    const y = insert == null ? null : boundaryClientY(view, insert);
    if (y == null) return clear();
    show(box.left, box.width, y);
  };
  doc.addEventListener("dragover", track, true);
  doc.addEventListener("drop", track, true);
  doc.addEventListener("dragend", clear);
  return () => {
    clear();
    doc.removeEventListener("dragover", track, true);
    doc.removeEventListener("drop", track, true);
    doc.removeEventListener("dragend", clear);
  };
}

/** The last pointer position over the page. Drag-handle rules do not receive it. */
let lastPointer: { x: number; y: number } | null = null;

/** Keeps {@link lastPointer} current while a side menu is mounted. */
function trackPointer(): () => void {
  const onMove = (event: MouseEvent) => {
    lastPointer = { x: event.clientX, y: event.clientY };
  };
  document.addEventListener("mousemove", onMove, { capture: true, passive: true });
  return () => document.removeEventListener("mousemove", onMove, { capture: true });
}

/**
 * A list item with nested items is only the target beside its own first line.
 * Beside a nested row (including over that row's bullet, which ProseMirror maps
 * into the parent's text), the parent is skipped, so the nested item keeps the
 * handle while the pointer travels to it.
 */
export const nestedListRowRule: DragHandleRule = {
  id: "nestedListRow",
  evaluate: ({ node, pos, view }) => {
    if ((node.type.name !== "listItem" && node.type.name !== "taskItem") || !lastPointer || node.childCount < 2) return 0;
    let nested = false;
    node.forEach((child) => {
      if (child.type.name === "bulletList" || child.type.name === "orderedList" || child.type.name === "taskList") nested = true;
    });
    if (!nested) return 0;
    const first = view.nodeDOM(pos + 1);
    if (!(first instanceof HTMLElement)) return 0;
    const box = first.getBoundingClientRect();
    return lastPointer.y >= box.top && lastPointer.y <= box.bottom ? 0 : 1000;
  },
};

/**
 * Containers whose inner blocks keep their own handle, including at the left
 * edge. A nested list item is inside its parent item: without this, reaching
 * for its handle crosses its left edge and the handle jumps to the parent.
 */
const NESTED_HANDLE_CONTAINERS = new Set(["toggle", "column", "listItem", "taskItem"]);

/**
 * A block inside a toggle, column, or list item keeps its own handle. The handle
 * sits on the block's left edge, and edge detection deducts 500 points per depth
 * there, which hands the handle to the outer block. Cancel that penalty so the
 * inner block stays the target and can be dragged.
 */
export const calloutChildRule: DragHandleRule = {
  id: "calloutChild",
  evaluate: ({ $pos, depth }) => {
    for (let level = depth - 1; level > 0; level -= 1) {
      if (NESTED_HANDLE_CONTAINERS.has($pos.node(level).type.name)) return -(500 * depth);
    }
    return 0;
  },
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
    const label = item.localize?.(messages) ?? item.label;
    const binding = item.shortcutId
      ? (editor.storage.editorCommands?.shortcuts?.[item.shortcutId] ?? DEFAULT_SHORTCUTS[item.shortcutId])
      : undefined;
    return (
      <Fragment key={item.id}>
        {item.separatorBefore && index > 0 ? <MenuSeparator /> : null}
        {item.items ? (
          <MenuSub label={label}>
            <SideMenuEntries items={item.items} editor={editor} block={block} renderItem={renderItem} />
          </MenuSub>
        ) : (
          <MenuItem
            className="whitespace-nowrap"
            variant={item.variant}
            disabled={item.disabled?.(editor, block) ?? false}
            aria-current={item.isActive?.(editor) ? "true" : undefined}
            onSelect={() => block && item.onSelect?.(editor, block)}
          >
            <BlockIconView icon={item.icon} />
            {label}
            <ShortcutKeys binding={binding} />
          </MenuItem>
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
  // eslint-disable-next-line react-hooks/refs -- latest-value ref: written each render, read only in effects and event handlers
  gutterFor.current = (node, pos) =>
    listItemVirtualElement(editor, node, pos, dir) ?? containerGutterElement(editor, node, pos, dir);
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
      touch && currentEditor.isInitialized
        ? getTopLevelBlockAt(currentEditor.view, currentEditor.state.selection.from)
        : null,
    equalityFn: (a, b) => a?.pos === b?.pos && a?.node === b?.node,
  });
  const viewReady = useEditorState({
    editor,
    selector: ({ editor: currentEditor }) => currentEditor.isInitialized,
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

  useEffect(() => trackPointer(), []);

  useEffect(() => {
    if (touch || !viewReady) return;
    const dom = editor.view.dom;
    const frame = dom.closest<HTMLElement>("[data-editor-frame]");
    if (!frame) return;
    // The handle is a sibling of the editable surface. Leaving via the grip
    // skips TipTap's mouseleave, so let it clear the hovered block here too.
    const leave = () => dom.dispatchEvent(new MouseEvent("mouseleave"));
    frame.addEventListener("mouseleave", leave);
    const stopTracking = trackBlockDrop(editor, frame);
    return () => {
      stopTracking();
      frame.removeEventListener("mouseleave", leave);
    };
  }, [editor, touch, viewReady]);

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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- opening the block menu from the keyboard targets the caret's block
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
            nested={{ rules: [quoteParagraphRule, calloutContentRule, calloutChildRule, nestedListRowRule, tableContentRule] }}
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
  // 24px for a mouse. For touch, 44px tall but 28px wide: the pair is 56px, the
  // frame's start gutter, so the handle stays beside the text and on the page.
  // 28×44 is still well over the 24×24 minimum target size.
  const size = touch ? "h-11 w-7" : "h-6 w-6";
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
        <TouchGrip
          editor={editor}
          block={block}
          touch={touch}
          menuOpen={menuOpen}
          label={messages.sideMenu.openMenu}
          className={`${touch ? "cursor-pointer" : "cursor-grab"} flex items-center justify-center active:cursor-grabbing ${size} hover:bg-muted rounded-sm`}
          onOpen={() => setMenuOpen(true)}
        >
          <GripVertical className="size-4" />
        </TouchGrip>

        <Menu
          // An invisible stand-in over the grip: the grip itself handles press and drag.
          trigger={<TriggerButton className="pointer-events-none absolute inset-0" tabIndex={-1} aria-hidden="true" />}
          open={menuOpen}
          onOpenChange={setMenuOpen}
          align="start"
          side={dir === "rtl" ? "left" : "right"}
          className="w-max min-w-56"
          aria-label={messages.sideMenu.menu}
          returnFocusTo={editor}
        >
          {children ?? <SideMenuEntries items={items} editor={editor} block={block} renderItem={renderItem} />}
        </Menu>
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
    const blockRect = blockHandleRect(dom, handle);
    const frameRect = frame.getBoundingClientRect();
    handle.style.top = `${blockRect.top - frameRect.top}px`;
  }, [editor, block]);
  if (!block) return null;
  return (
    <div
      ref={ref}
      className="drag-handle drag-handle-touch absolute start-0"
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
  const rect = blockHandleRect(dom, handle);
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
