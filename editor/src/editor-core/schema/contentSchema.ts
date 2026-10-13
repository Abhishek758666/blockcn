import {
  createDocument,
  Extension,
  Node,
  type Content,
  type Editor,
  type JSONContent,
} from "@tiptap/core";
import type { NodeType, Schema } from "@tiptap/pm/model";
import { getMessages } from "../i18n/I18n";

/** Version written by this build. Documents older than this are migrated on load. */
export const BLOCKCN_SCHEMA_VERSION = 1;

export type DocumentMigration = (json: JSONContent) => JSONContent;

/** Fired when a document is still invalid after migrations and unknown-node wrapping. */
export interface ContentErrorInfo {
  error: Error;
  /** The document that failed validation (already migrated and wrapped). */
  json: JSONContent;
  disableCollaboration: () => void;
}

export interface ContentSchemaOptions {
  migrations: Record<number, DocumentMigration>;
  onContentError?: (info: ContentErrorInfo) => void;
}

const UNKNOWN_BLOCK = "unknownBlock";
const UNKNOWN_INLINE = "unknownInline";

const contentPreparers: ((json: JSONContent, editor?: Editor) => JSONContent)[] = [];

/**
 * Rewrite a document before the content check. Add-ons use this for layouts
 * the schema rejects but the editor can repair (a one-column layout, for example).
 * `editor` is set when the check runs inside an editor, so a preparer can read
 * that editor's extension options.
 */
export function registerContentPreparer(preparer: (json: JSONContent, editor?: Editor) => JSONContent) {
  contentPreparers.push(preparer);
}

function isDocJson(content: unknown): content is JSONContent {
  if (!content || typeof content !== "object" || Array.isArray(content)) return false;
  const type = (content as { type?: unknown }).type;
  return type === "doc";
}

function versionOf(json: JSONContent): number {
  const value = json.attrs?.schemaVersion;
  return typeof value === "number" ? value : 1;
}

/** Highest version the given migrations can reach, at least `BLOCKCN_SCHEMA_VERSION`. */
export function migrationTarget(migrations: Record<number, DocumentMigration>): number {
  const next = Object.keys(migrations).map(Number).filter((key) => Number.isFinite(key));
  const reached = next.length ? Math.max(...next) + 1 : BLOCKCN_SCHEMA_VERSION;
  return Math.max(BLOCKCN_SCHEMA_VERSION, reached);
}

/**
 * Run `migrations` in ascending source-version order. A missing `schemaVersion`
 * is version 1. The result is stamped with the version the migrations reach.
 */
export function migrateDocument(
  json: JSONContent,
  migrations: Record<number, DocumentMigration> = {},
): JSONContent {
  let doc = structuredClone(json);
  let version = versionOf(doc);
  const target = migrationTarget(migrations);
  const keys = Object.keys(migrations)
    .map(Number)
    .filter((key) => Number.isFinite(key))
    .sort((a, b) => a - b);
  for (const from of keys) {
    if (version !== from || from >= target) continue;
    doc = migrations[from]!(doc);
    const stamped = versionOf(doc);
    version = stamped > from ? stamped : from + 1;
    doc = { ...doc, attrs: { ...doc.attrs, schemaVersion: version } };
  }
  if (versionOf(doc) < target) {
    doc = { ...doc, attrs: { ...doc.attrs, schemaVersion: target } };
  } else if (typeof doc.attrs?.schemaVersion !== "number") {
    doc = { ...doc, attrs: { ...doc.attrs, schemaVersion: version } };
  }
  return doc;
}

function parentAllowsBlocks(parent: NodeType): boolean {
  const content = parent.spec.content ?? "";
  return content.includes("block");
}

function stripUnknownMarks(node: JSONContent, schema: Schema): JSONContent {
  if (!node.marks?.length) return node;
  const marks = node.marks.filter((mark) => schema.marks[mark.type]);
  if (marks.length === node.marks.length) return node;
  const next = { ...node };
  if (marks.length) next.marks = marks;
  else delete next.marks;
  return next;
}

function wrapNode(node: JSONContent, schema: Schema, parent: NodeType): JSONContent {
  if (!node || node.type === "text" || !node.type) return stripUnknownMarks(node, schema);
  if (
    (node.type === UNKNOWN_BLOCK || node.type === UNKNOWN_INLINE) &&
    node.attrs &&
    typeof node.attrs.original === "object" &&
    node.attrs.original
  ) {
    return node;
  }
  const nodeType = schema.nodes[node.type];
  if (!nodeType) {
    const type = parentAllowsBlocks(parent) ? UNKNOWN_BLOCK : UNKNOWN_INLINE;
    return { type, attrs: { original: structuredClone(node) } };
  }
  const content = node.content?.map((child) => wrapNode(child, schema, nodeType));
  return stripUnknownMarks(content ? { ...node, content } : node, schema);
}

/** Replace nodes this schema does not know with a wrapper that keeps their JSON. */
export function wrapUnknownNodes(json: JSONContent, schema: Schema): JSONContent {
  return wrapNode(json, schema, schema.topNodeType);
}

/** Migrations, then unknown-node wrapping. Non-document content is returned as-is. */
export function prepareDocument(
  content: Content,
  schema: Schema,
  migrations: Record<number, DocumentMigration> = {},
  editor?: Editor,
): Content {
  if (!isDocJson(content)) return content;
  const migrated = wrapUnknownNodes(migrateDocument(content, migrations), schema);
  return contentPreparers.reduce((json, preparer) => preparer(json, editor), migrated);
}

function unwrapNode(json: JSONContent): JSONContent {
  const original = json.attrs?.original;
  if (
    (json.type === UNKNOWN_BLOCK || json.type === UNKNOWN_INLINE) &&
    original &&
    typeof original === "object"
  ) {
    return unwrapNode(original as JSONContent);
  }
  if (!json.content) return json;
  return { ...json, content: json.content.map((child) => unwrapNode(child)) };
}

/** Restore wrapped nodes so a save writes the JSON that was loaded. */
export function unwrapUnknownNodes(json: JSONContent): JSONContent {
  return unwrapNode(json);
}

function unsupportedLabel(editor: { storage?: unknown }): string {
  try {
    return getMessages(editor as Parameters<typeof getMessages>[0]).unknownBlock.label;
  } catch {
    return "Unsupported block";
  }
}

function unknownAttributes() {
  return {
    original: {
      default: null as JSONContent | null,
      rendered: false,
    },
  };
}

function unknownDom(tag: string, label: string, inline: boolean) {
  const dom = document.createElement(tag);
  dom.dataset.unknownBlock = "";
  if (inline) dom.dataset.unknownInline = "";
  dom.className = inline ? "blockcn-unknown-inline" : "blockcn-unknown-block";
  dom.textContent = label;
  return dom;
}

/** Document node that stores `attrs.schemaVersion`. */
export const SchemaDocument = Node.create({
  name: "doc",
  topNode: true,
  content: "block+",
  addAttributes() {
    return {
      schemaVersion: {
        default: BLOCKCN_SCHEMA_VERSION,
        rendered: false,
      },
    };
  },
  renderMarkdown(node, helpers) {
    if (!node.content) return "";
    return helpers.renderChildren(node.content, "\n\n");
  },
});

/** Keeps a block this schema does not know, and shows it as unsupported. */
export const UnknownBlock = Node.create({
  name: UNKNOWN_BLOCK,
  group: "block",
  atom: true,
  selectable: true,
  addAttributes: unknownAttributes,
  parseHTML() {
    return [{ tag: "div[data-unknown-block]" }];
  },
  renderHTML() {
    return ["div", { "data-unknown-block": "", class: "blockcn-unknown-block" }, "Unsupported block"];
  },
  addNodeView() {
    return () => ({ dom: unknownDom("div", unsupportedLabel(this.editor), false) });
  },
});

/** Same preservation for an unknown node that sat in inline content. */
export const UnknownInline = Node.create({
  name: UNKNOWN_INLINE,
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: unknownAttributes,
  parseHTML() {
    return [{ tag: "span[data-unknown-inline]" }];
  },
  renderHTML() {
    return ["span", { "data-unknown-inline": "", class: "blockcn-unknown-inline" }, "Unsupported block"];
  },
  addNodeView() {
    return () => ({ dom: unknownDom("span", unsupportedLabel(this.editor), true) });
  },
});

/**
 * On load: migrate, wrap unknown nodes, then let Tiptap's content check run.
 * Unknown nodes round-trip through `getJSON`. Anything still invalid calls
 * `onContentError` instead of being dropped without notice.
 */
export const ContentSchema = Extension.create<ContentSchemaOptions>({
  name: "contentSchema",
  addOptions() {
    return { migrations: {} };
  },
  onBeforeCreate() {
    const editor = this.editor;
    const migrations = this.options.migrations ?? {};
    const report = this.options.onContentError;
    editor.options.enableContentCheck = true;
    if (isDocJson(editor.options.content)) {
      editor.options.content = prepareDocument(editor.options.content, editor.schema, migrations, editor);
    }
    const checked = editor.options.content;
    editor.options.onContentError = ({ error, disableCollaboration }) => {
      const json = isDocJson(checked) ? checked : { type: "doc" };
      report?.({ error, json, disableCollaboration });
    };
    const read = editor.getJSON.bind(editor);
    editor.getJSON = () => unwrapUnknownNodes(read()) as ReturnType<typeof read>;
  },
  addCommands() {
    return {
      setContent:
        (content, options) =>
        ({ editor, tr, dispatch, commands }) => {
          const prepared = isDocJson(content)
            ? prepareDocument(content, editor.schema, this.options.migrations, editor)
            : content;
          const { errorOnInvalidContent, emitUpdate = true, parseOptions = {} } = options ?? {};
          const check = errorOnInvalidContent ?? editor.options.enableContentCheck;
          if (parseOptions.preserveWhitespace !== "full") {
            const document = createDocument(prepared, editor.schema, parseOptions, {
              errorOnInvalidContent: check,
            });
            if (dispatch) {
              tr.replaceWith(0, tr.doc.content.size, document).setMeta("preventUpdate", !emitUpdate);
            }
            return true;
          }
          if (dispatch) tr.setMeta("preventUpdate", !emitUpdate);
          return commands.insertContentAt({ from: 0, to: tr.doc.content.size }, prepared, {
            parseOptions,
            errorOnInvalidContent: check,
          });
        },
    };
  },
});
