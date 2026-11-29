import { Extension, type Editor, type JSONContent } from "@tiptap/core";

/** Context handed to a node serializer while walking a document. */
export interface ExportHtmlCtx {
  /** Data URLs collected for drawing blocks, in document order. */
  drawings: string[];
  /** Index of the next drawing to consume. */
  i: number;
  /** Schema of the editor that owns this export, when there is one. */
  schema?: import("@tiptap/pm/model").Schema;
  /** The document being serialized, so a block can read the whole tree. */
  root?: JSONContent;
  renderBlocks: (nodes: JSONContent[] | undefined) => string;
  /** Next drawing data URL, or null when the list is exhausted. */
  takeDrawing: () => string | null;
}

export type NodeSerializer<Ctx> = {
  html: (node: JSONContent, ctx: Ctx) => string;
  /**
   * Optional HTML for the visual (on-screen) HTML and PDF export, used when the
   * block has not painted yet because it is still below the fold. It may load
   * a library first. Without it, `html` is used.
   */
  paint?: (node: JSONContent, inline: boolean) => Promise<string | null>;
  /**
   * Optional Word serializer. Load `docx` inside the function
   * (`await import("docx")`), not as a top-level import, so the library
   * stays out of the editor's first load. Return the `docx` block objects
   * (`Paragraph`, `Table`).
   */
  docx?: (
    node: JSONContent,
    ctx: {
      level: number;
      renderBlocks: (nodes: JSONContent[]) => Promise<unknown[]>;
      renderInline: (nodes: JSONContent[] | undefined) => unknown[];
    },
  ) => unknown[] | Promise<unknown[]>;
};

/** HTML serializers keyed by node name. One map belongs to one editor. */
export type SerializerMap = Record<string, NodeSerializer<ExportHtmlCtx>>;

export type DrawingCollector = (doc: JSONContent) => Promise<string[]>;

/** Rewrites the document before any export format sees it (the comments add-on adds footnotes here). */
export type ExportDocPreparer = (doc: JSONContent, editor: Editor) => JSONContent;

export interface ExportRegistryData {
  serializers: SerializerMap;
  /** Supplied by the Excalidraw add-on. Absent means this editor exports no drawings. */
  collectDrawings?: DrawingCollector;
  /** Add-ons' document rewrites, run in install order. */
  prepareDoc?: ExportDocPreparer;
}

const fallbackSerializers = new Map<string, NodeSerializer<unknown>>();
let fallbackCollector: DrawingCollector = async () => [];
let warnedSerializer = false;
let warnedCollector = false;

function warnDeprecated(kind: "serializer" | "collector") {
  if (process.env.NODE_ENV === "production") return;
  if (kind === "serializer") {
    if (warnedSerializer) return;
    warnedSerializer = true;
    console.warn(
      "blockcn: registerSerializer is deprecated and writes a shared fallback. Put `serializers` on the add-on; each editor keeps its own.",
    );
    return;
  }
  if (warnedCollector) return;
  warnedCollector = true;
  console.warn(
    "blockcn: registerDrawingCollector is deprecated and writes a shared fallback. Put `collectDrawings` on the add-on; each editor keeps its own.",
  );
}

/**
 * @deprecated Writes a process-wide fallback used only when an export is given
 * no registry. Prefer `serializers` on `defineAddon`. Removed in the next minor.
 */
export function registerSerializer<Ctx>(nodeName: string, serializer: NodeSerializer<Ctx>) {
  warnDeprecated("serializer");
  fallbackSerializers.set(nodeName, serializer as NodeSerializer<unknown>);
}

export function serializerFor<Ctx>(nodeName: string, registry?: SerializerMap): NodeSerializer<Ctx> | undefined {
  const found = registry?.[nodeName] ?? fallbackSerializers.get(nodeName);
  return found as NodeSerializer<Ctx> | undefined;
}

/**
 * @deprecated Writes a process-wide fallback. Prefer `collectDrawings` on the
 * add-on. Removed in the next minor.
 */
export function registerDrawingCollector(collector: DrawingCollector) {
  warnDeprecated("collector");
  fallbackCollector = collector;
}

/** Drawings for `doc`. Pass the editor's collector so another editor's add-on is not used. */
export function collectDrawingDataUrls(doc: JSONContent, collector?: DrawingCollector): Promise<string[]> {
  return (collector ?? fallbackCollector)(doc);
}

function chainPreparers(first: ExportDocPreparer | undefined, next: ExportDocPreparer): ExportDocPreparer {
  return first ? (doc, editor) => next(first(doc, editor), editor) : next;
}

export function mergeExportRegistries(
  addons: readonly { serializers?: SerializerMap; collectDrawings?: DrawingCollector; prepareExport?: ExportDocPreparer }[],
): ExportRegistryData {
  const serializers: SerializerMap = {};
  let collectDrawings: DrawingCollector | undefined;
  let prepareDoc: ExportDocPreparer | undefined;
  for (const addon of addons) {
    if (addon.serializers) Object.assign(serializers, addon.serializers);
    if (addon.collectDrawings) collectDrawings = addon.collectDrawings;
    if (addon.prepareExport) prepareDoc = chainPreparers(prepareDoc, addon.prepareExport);
  }
  return prepareDoc ? { serializers, collectDrawings, prepareDoc } : { serializers, collectDrawings };
}

/** The document an export should serialize: `doc` after every add-on's `prepareExport`. */
export function prepareExportDoc(editor: Editor, doc: JSONContent): JSONContent {
  const prepare = exportRegistryOf(editor)?.prepareDoc;
  return prepare ? prepare(doc, editor) : doc;
}

declare module "@tiptap/core" {
  interface Storage {
    blockcnExport?: { registry: ExportRegistryData };
  }
}

/** Holds this editor's serializers and drawing collector. One per editor. */
export const BlockcnExport = Extension.create<ExportRegistryData>({
  name: "blockcnExport",

  addOptions() {
    return { serializers: {} };
  },

  addStorage() {
    return { registry: { serializers: {} } };
  },

  onBeforeCreate() {
    this.storage.registry = {
      serializers: { ...this.options.serializers },
      collectDrawings: this.options.collectDrawings,
      ...(this.options.prepareDoc ? { prepareDoc: this.options.prepareDoc } : {}),
    };
  },
});

/**
 * Merges an add-on's serializers into the editor's registry at create time.
 * The name is unique per add-on so several can be installed together.
 */
export function bindExportRegistry(id: string, data: ExportRegistryData) {
  return Extension.create({
    name: `blockcnExport/${id}`,
    onBeforeCreate() {
      const slot = this.editor.storage.blockcnExport;
      if (!slot) return;
      Object.assign(slot.registry.serializers, data.serializers);
      if (data.collectDrawings) slot.registry.collectDrawings = data.collectDrawings;
      if (data.prepareDoc) slot.registry.prepareDoc = chainPreparers(slot.registry.prepareDoc, data.prepareDoc);
    },
  });
}

export function exportRegistryOf(editor: Pick<Editor, "storage"> | null | undefined): ExportRegistryData | undefined {
  return editor?.storage.blockcnExport?.registry;
}
