import { createContext, useContext } from "react";
import type { Editor } from "@tiptap/core";
import type { LucideIcon } from "lucide-react";
import {
  CORE_TURN_INTO_ITEMS,
  deleteBlock,
  duplicateBlock,
  mergeTurnIntoItems,
  type TopLevelBlock,
  type TurnIntoItem,
} from "@/editor-core/commands/blockCommands";
import {
  isOutlineBlock,
  readOutlineRole,
  setBlockOutline,
} from "@/editor-core/outline/OutlineRole";

export interface SideMenuItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  variant?: "default" | "destructive";
  /** Draw a separator before this item when it is not the first visible item. */
  separatorBefore?: boolean;
  /** Omit the item when this returns false. */
  when?: (editor: Editor, block: TopLevelBlock | null) => boolean;
  isActive?: (editor: Editor) => boolean;
  onSelect?: (editor: Editor, block: TopLevelBlock) => void;
  /** Submenu entries. The parent item does not call `onSelect`. */
  items?: SideMenuItem[];
}

/** Block dropdown contents. Filter or extend the array, then pass it as `menuItems`. */
export function defaultSideMenuItems(options?: { turnInto?: TurnIntoItem[] }): SideMenuItem[] {
  const turnInto = mergeTurnIntoItems(CORE_TURN_INTO_ITEMS, options?.turnInto);
  return [
    {
      id: "turn-into",
      label: "Turn into",
      items: turnInto.map((item) => ({
        id: item.id,
        label: item.label,
        icon: item.icon,
        isActive: item.isActive,
        when: (editor, block) => block != null && (item.canApply?.(editor, block) ?? true),
        onSelect: (editor, block) => {
          if (item.canApply?.(editor, block) ?? true) item.apply(editor, block);
        },
      })),
    },
    {
      id: "duplicate",
      label: "Duplicate",
      onSelect: (editor, block) => duplicateBlock(editor, block),
    },
    {
      id: "outline-section",
      label: "Add as section",
      separatorBefore: true,
      when: (_editor, block) => block != null && isOutlineBlock(block.node),
      onSelect: (editor, block) => setBlockOutline(editor, block, "section"),
    },
    {
      id: "outline-subsection",
      label: "Add as subsection",
      when: (_editor, block) => block != null && isOutlineBlock(block.node),
      onSelect: (editor, block) => setBlockOutline(editor, block, "item"),
    },
    {
      id: "outline-remove",
      label: "Remove from outline",
      when: (_editor, block) =>
        block != null && isOutlineBlock(block.node) && readOutlineRole(block.node) != null,
      onSelect: (editor, block) => setBlockOutline(editor, block, null),
    },
    {
      id: "delete",
      label: "Delete",
      variant: "destructive",
      separatorBefore: true,
      onSelect: (editor, block) => deleteBlock(editor, block),
    },
  ];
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
