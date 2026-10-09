import { Shapes } from "lucide-react";
import {
  insertAtomBlock,
  type SlashCategory,
} from "@/editor-core/slash/items";

/** Slash menu entry contributed by excalidraw-block — merges with table-toolbar's "Advanced" category via `mergeSlashCategories`. */
export const EXCALIDRAW_SLASH_CATEGORY: SlashCategory = {
  id: "advanced",
  title: "Advanced",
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
      category: "advanced",
      command: (editor, range) =>
        insertAtomBlock(editor, range, "excalidrawBlock"),
    },
  ],
};
