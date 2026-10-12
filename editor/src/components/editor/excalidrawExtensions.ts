import "./excalidraw/exportDrawings";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ExcalidrawBlockView } from "./ExcalidrawBlockView";
import { ExcalidrawBlockNode } from "./excalidraw/node";

const ExcalidrawBlockViewExt = ExcalidrawBlockNode.extend({
  addNodeView() {
    return ReactNodeViewRenderer(ExcalidrawBlockView, {
      as: "div",
      attrs: { draggable: "false" },
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement | null;
        const onBoard = Boolean(
          target?.closest?.("[data-excalidraw-interactive]"),
        );
        if (!onBoard) return false;
        if (event.type === "dragstart" || event.type.startsWith("drag")) {
          event.preventDefault();
        }
        return true;
      },
    });
  },
});

/** Excalidraw whiteboard node with its React NodeView. */
export const excalidrawExtensions = [ExcalidrawBlockViewExt];
