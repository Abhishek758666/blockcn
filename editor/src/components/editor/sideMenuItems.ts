import { createContext, useContext } from "react";
import { Link2, ArrowDown, ArrowUp } from "lucide-react";
import type { Editor } from "@tiptap/core";
import type { BlockIcon } from "../../editor-core/icon";
import { announceTurnedInto, stampAnnouncement } from "../../editor-core/a11y/announce";
import { getMessages } from "../../editor-core/i18n/I18n";
import type { Messages } from "../../editor-core/i18n/messages";
import {
  CORE_TURN_INTO_ITEMS,
  deleteBlock,
  duplicateBlock,
  mergeTurnIntoItems,
  type TopLevelBlock,
  type TurnIntoItem,
} from "../../editor-core/commands/blockCommands";
import { TEXT_PALETTE } from "../../lib/colorPalette";
import {
  blocksForMenu,
  canApplyTurnInto,
  colorSelectedBlocks,
  deleteSelectedBlocks,
  duplicateSelectedBlocks,
  moveSelectedBlocks,
  turnSelectedBlocksInto,
} from "../../editor-core/selection/multiBlock";
import { copyBlockLink } from "../../editor-core/schema/blockId";
import { hasExtension } from "../../editor-core/schema/coreAvailability";
import type { BlockcnCommandId } from "../../editor-core/commands/shortcuts";
import {
  isOutlineBlock,
  readOutlineRole,
  setBlockOutline,
} from "../../editor-core/outline/OutlineRole";

export interface SideMenuItem {
  id: string;
  label: string;
  icon?: BlockIcon;
  variant?: "default" | "destructive";
  /** Draw a separator before this item when it is not the first visible item. */
  separatorBefore?: boolean;
  /** Omit the item when this returns false. */
  when?: (editor: Editor, block: TopLevelBlock | null) => boolean;
  isActive?: (editor: Editor) => boolean;
  onSelect?: (editor: Editor, block: TopLevelBlock) => void;
  /** Submenu entries. The parent item does not call `onSelect`. */
  items?: SideMenuItem[];
  /** Greyed out, still shown. */
  disabled?: (editor: Editor, block: TopLevelBlock | null) => boolean;
  /** Renders the configured key for this command beside the label. */
  shortcutId?: BlockcnCommandId;
  /** The label in the current messages; `label` is the fallback. */
  localize?: (messages: Messages) => string | undefined;
}

/** Block dropdown contents. Filter or extend the array, then pass it as `menuItems`. */
export function defaultSideMenuItems(options?: { turnInto?: TurnIntoItem[] }): SideMenuItem[] {
  const turnInto = mergeTurnIntoItems(CORE_TURN_INTO_ITEMS, options?.turnInto);
  const turnIntoItems: SideMenuItem[] = turnInto.map((item) => ({
    id: item.id,
    label: item.label,
    localize: (messages) => messages.turnInto.items[item.id] ?? messages.slash.items[item.id]?.label,
    icon: item.icon,
    isActive: item.isActive,
    when: (editor, block) => {
      const blocks = blocksForMenu(editor.state, block);
      if (blocks.length > 1) return canApplyTurnInto(editor, item.id, blocks);
      return block != null && (item.canApply?.(editor, block) ?? true);
    },
    onSelect: (editor, block) => {
      const blocks = blocksForMenu(editor.state, block);
      if (blocks.length > 1) {
        if (turnSelectedBlocksInto(editor, item.id, block)) announceTurnedInto(editor, item.id);
        return;
      }
      if (block && (item.canApply?.(editor, block) ?? true)) {
        item.apply(editor, block);
        announceTurnedInto(editor, item.id);
      }
    },
  }));
  return [
    {
      id: "turn-into",
      label: "Turn into",
      localize: (messages) => messages.turnInto.title,
      when: (editor, block) => turnIntoItems.some((item) => item.when?.(editor, block) ?? true),
      items: turnIntoItems,
    },
    {
      id: "color",
      label: "Color",
      localize: (messages) => messages.sideMenu.color,
      when: (editor) => hasExtension(editor, "color"),
      items: TEXT_PALETTE.map((swatch) => ({
        id: `color-${swatch.id ?? swatch.name}`,
        label: swatch.name,
        localize: (messages) => (swatch.id ? messages.colors[swatch.id] : undefined),
        onSelect: (editor: Editor, block: TopLevelBlock) => {
          colorSelectedBlocks(editor, swatch.value, block);
        },
      })),
    },
    {
      id: "duplicate",
      label: "Duplicate",
      localize: (messages) => messages.sideMenu.duplicate,
      onSelect: (editor, block) => {
        if (blocksForMenu(editor.state, block).length > 1) duplicateSelectedBlocks(editor, block);
        else duplicateBlock(editor, block);
      },
    },
    {
      id: "move-up",
      label: "Move up",
      icon: ArrowUp,
      localize: (messages) => messages.sideMenu.moveUp,
      shortcutId: "moveBlockUp",
      disabled: (editor, block) => !canMoveBlock(editor, block, -1),
      onSelect: (editor, block) => moveMenuBlock(editor, block, -1),
    },
    {
      id: "move-down",
      label: "Move down",
      icon: ArrowDown,
      localize: (messages) => messages.sideMenu.moveDown,
      shortcutId: "moveBlockDown",
      disabled: (editor, block) => !canMoveBlock(editor, block, 1),
      onSelect: (editor, block) => moveMenuBlock(editor, block, 1),
    },
    {
      id: "copy-link",
      label: "Copy link to block",
      icon: Link2,
      localize: (messages) => messages.sideMenu.copyLink,
      separatorBefore: true,
      onSelect: (editor, block) => {
        void copyBlockLink(editor, block);
      },
    },
    {
      id: "outline-section",
      label: "Add as section",
      localize: (messages) => messages.sideMenu.addSection,
      separatorBefore: true,
      when: (_editor, block) => block != null && isOutlineBlock(block.node),
      onSelect: (editor, block) => setBlockOutline(editor, block, "section"),
    },
    {
      id: "outline-subsection",
      label: "Add as subsection",
      localize: (messages) => messages.sideMenu.addSubsection,
      when: (_editor, block) => block != null && isOutlineBlock(block.node),
      onSelect: (editor, block) => setBlockOutline(editor, block, "item"),
    },
    {
      id: "outline-remove",
      label: "Remove from outline",
      localize: (messages) => messages.sideMenu.removeFromOutline,
      when: (_editor, block) =>
        block != null && isOutlineBlock(block.node) && readOutlineRole(block.node) != null,
      onSelect: (editor, block) => setBlockOutline(editor, block, null),
    },
    {
      id: "delete",
      label: "Delete",
      localize: (messages) => messages.sideMenu.delete,
      variant: "destructive",
      separatorBefore: true,
      onSelect: (editor, block) => {
        if (blocksForMenu(editor.state, block).length > 1) deleteSelectedBlocks(editor, block);
        else deleteBlock(editor, block);
      },
    },
  ];
}

/** Whether Move up/down can shift `block` (or the multi-block selection) one step. */
export function canMoveBlock(editor: Editor, block: TopLevelBlock | null, direction: -1 | 1): boolean {
  if (!block) return false;
  const blocks = blocksForMenu(editor.state, block);
  if (blocks.length > 1) {
    const first = blocks[0];
    const last = blocks[blocks.length - 1];
    if (!first || !last) return false;
    const index = editor.state.doc.resolve(first.pos).index(0);
    return direction < 0 ? index > 0 : index + blocks.length < editor.state.doc.childCount;
  }
  const $pos = editor.state.doc.resolve(block.pos);
  const index = $pos.index();
  return direction < 0 ? index > 0 : index < $pos.parent.childCount - 1;
}

/** Moves the menu's blocks one step. A multi-block selection is one transaction. Nested blocks stay in their container. */
export function moveMenuBlock(editor: Editor, block: TopLevelBlock, direction: -1 | 1): boolean {
  if (!canMoveBlock(editor, block, direction)) return false;
  if (blocksForMenu(editor.state, block).length > 1) return moveSelectedBlocks(editor, direction);
  const { pos, node, end } = block;
  const tr = editor.state.tr;
  if (direction < 0) {
    const previous = editor.state.doc.resolve(pos).nodeBefore;
    if (!previous) return false;
    tr.delete(pos, end).insert(pos - previous.nodeSize, node);
  } else {
    const following = editor.state.doc.resolve(end).nodeAfter;
    if (!following) return false;
    const target = end + following.nodeSize;
    tr.delete(pos, end);
    tr.insert(tr.mapping.map(target), node);
  }
  const messages = getMessages(editor).announcements;
  stampAnnouncement(tr, direction < 0 ? messages.movedUp : messages.movedDown);
  editor.view.dispatch(tr);
  return true;
}

/**
 * `items` reorders or subsets the default ids. `filterItems` drops entries,
 * including nested ones, from that list.
 */
export function resolveSideMenuItems(
  source: readonly SideMenuItem[],
  options: {
    items?: readonly string[];
    filterItems?: (item: SideMenuItem, editor: Editor, block: TopLevelBlock | null) => boolean;
    editor: Editor;
    block: TopLevelBlock | null;
  },
): SideMenuItem[] {
  let list = [...source];
  if (options.items) {
    const byId = new Map(source.map((item) => [item.id, item]));
    list = options.items.flatMap((id) => {
      const item = byId.get(id);
      return item ? [item] : [];
    });
  }
  const filter = options.filterItems;
  if (!filter) return list;
  const walk = (items: SideMenuItem[]): SideMenuItem[] =>
    items.flatMap((item) => {
      if (!filter(item, options.editor, options.block)) return [];
      if (!item.items) return [item];
      return [{ ...item, items: walk(item.items) }];
    });
  return walk(list);
}

export const SideMenuBlockContext = createContext<TopLevelBlock | null | undefined>(undefined);

/** The block the side menu is hovering, or null when it is hidden. */
export function useSideMenuBlock(): TopLevelBlock | null {
  const value = useContext(SideMenuBlockContext);
  if (value === undefined) {
    throw new Error("useSideMenuBlock must be used inside SideMenu");
  }
  return value;
}
