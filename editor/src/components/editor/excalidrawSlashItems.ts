import { Shapes } from "lucide-react";
import {
  SLASH_CATEGORY_ADVANCED,
  SLASH_CATEGORY_ORDER,
  insertAtomBlock,
  type SlashCategory,
} from "../../editor-core/slash/items";

/** Slash menu entry contributed by excalidraw-block — merges with table-toolbar's "Advanced" category via `mergeSlashCategories`. */
export const EXCALIDRAW_SLASH_CATEGORY: SlashCategory = {
  id: SLASH_CATEGORY_ADVANCED,
  title: "Advanced",
  order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED],
  items: [
    {
      id: "excalidraw",
      type: null,
      label: "Excalidraw",
      description: "Draw diagrams and wireframes",
      keywords: [
        "excalidraw",
        "whiteboard",
        "diagram",
        "draw",
        "wireframe",
        "advanced",
      ],
      icon: Shapes,
      category: SLASH_CATEGORY_ADVANCED,
      command: (editor, range) =>
        insertAtomBlock(editor, range, "excalidrawBlock"),
    },
  ],
};
