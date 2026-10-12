import type { JSONContent } from "@tiptap/core";
import type { Schema } from "@tiptap/pm/model";

export type ExportHtmlCtx = {
  drawings: string[];
  i: number;
  schema?: Schema;
  root?: JSONContent;
  renderBlocks: (nodes: JSONContent[] | undefined) => string;
  takeDrawing: () => string | null;
};

export type NodeSerializer<Ctx> = {
  html?: (node: JSONContent, ctx: Ctx) => string;
  markdown?: (node: JSONContent, ctx: Ctx) => string;
};

const serializers = new Map<string, NodeSerializer<unknown>>();

export function registerSerializer<Ctx>(nodeName: string, serializer: NodeSerializer<Ctx>) {
  serializers.set(nodeName, serializer as NodeSerializer<unknown>);
}

export function serializerFor<Ctx>(nodeName: string): NodeSerializer<Ctx> | undefined {
  return serializers.get(nodeName) as NodeSerializer<Ctx> | undefined;
}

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
