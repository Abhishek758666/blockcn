import type { JSONContent } from "@tiptap/core";

/**
 * Addon export hooks. Core export does not import addon modules; an addon
 * registers itself when it is installed.
 */
export type DrawingCollector = (doc: JSONContent) => Promise<string[]>;

let collectDrawings: DrawingCollector = async () => [];

export function registerDrawingCollector(collector: DrawingCollector) {
  collectDrawings = collector;
}

export function collectDrawingDataUrls(doc: JSONContent): Promise<string[]> {
  return collectDrawings(doc);
}
