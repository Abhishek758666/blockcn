import type { ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../editor-core/addon";
import { collectExcalidrawDrawings, excalidrawSerializers } from "./excalidraw/exportDrawings";
import { createExcalidrawExtensions, type ExcalidrawOptions } from "./excalidrawExtensions";
import { EXCALIDRAW_SLASH_CATEGORY } from "./excalidrawSlashItems";

export type { ExcalidrawOptions };

/** Whiteboard block, its export, and its drawings in Word and PDF. */
export function excalidraw(options?: ExcalidrawOptions): BlockcnAddon<ReactNode> {
  return defineAddon<ReactNode>({
    id: "excalidraw",
    extensions: createExcalidrawExtensions(options),
    slash: EXCALIDRAW_SLASH_CATEGORY,
    serializers: excalidrawSerializers,
    collectDrawings: collectExcalidrawDrawings,
  });
}
