import { excalidrawExport } from "./excalidraw/exportDrawings";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { withBlockBoundary } from "../../components/editor/blockErrorBoundary";
import { ExcalidrawBlockView } from "./ExcalidrawBlockView";
import { createExcalidrawBlockView, useExcalidrawTheme, type ExcalidrawTheme } from "./excalidraw";
import { ExcalidrawBlockNode } from "./excalidraw/node";

export type ExcalidrawThemePreference = "light" | "dark" | "system";

export interface ExcalidrawOptions {
  /** `"system"` follows the app theme. `"light"` and `"dark"` force one. */
  theme?: ExcalidrawThemePreference;
}

export function excalidrawTheme(preference: ExcalidrawThemePreference, resolved: ExcalidrawTheme): ExcalidrawTheme {
  return preference === "system" ? resolved : preference;
}

type ExcalidrawView = ReturnType<typeof createExcalidrawBlockView>;

function blockExtensions(View: ExcalidrawView, theme: ExcalidrawThemePreference) {
  return ExcalidrawBlockNode.extend({
    addOptions() {
      return { ...this.parent?.(), theme };
    },
    addNodeView() {
      return ReactNodeViewRenderer(withBlockBoundary(View), {
        as: "div",
        attrs: { draggable: "false" },
        stopEvent: ({ event }) => {
          const target = event.target as HTMLElement | null;
          const onBoard = Boolean(target?.closest?.("[data-excalidraw-interactive]"));
          if (!onBoard) return false;
          if (event.type === "dragstart" || event.type.startsWith("drag")) {
            event.preventDefault();
          }
          return true;
        },
      });
    },
  });
}

export function createExcalidrawExtensions({ theme = "system" }: ExcalidrawOptions = {}) {
  function useFixedTheme() {
    return excalidrawTheme(theme, useExcalidrawTheme());
  }
  const View = theme === "system" ? ExcalidrawBlockView : createExcalidrawBlockView({ useTheme: useFixedTheme });
  return [blockExtensions(View, theme), excalidrawExport];
}

/** Excalidraw whiteboard node with its React NodeView. */
export const excalidrawExtensions = createExcalidrawExtensions();
