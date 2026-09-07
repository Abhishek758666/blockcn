import { createExcalidrawBlockView } from "@/components/editor/excalidraw";

/**
 * Default Excalidraw node view. Swap hooks or the composed tree with
 * `createExcalidrawBlockView` from `@/components/editor/excalidraw`.
 *
 * @example
 * const ExcalidrawBlockView = createExcalidrawBlockView(
 *   { debounceMs: 800, useTheme: () => "dark" },
 *   () => (
 *     <ExcalidrawBlock.NodeView>
 *       <ExcalidrawBlock.Canvas />
 *     </ExcalidrawBlock.NodeView>
 *   ),
 * );
 */
export const ExcalidrawBlockView = createExcalidrawBlockView();
