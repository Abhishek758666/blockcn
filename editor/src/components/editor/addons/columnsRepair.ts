import type { Editor, JSONContent } from "@tiptap/core";
import { registerContentPreparer } from "../../../editor-core/schema/contentSchema";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { Transaction } from "@tiptap/pm/state";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";

export const MIN_COLUMNS = 2;
export const MAX_COLUMNS = 5;

export interface ColumnsOptions {
  /** Fewest columns. Defaults to 2. A single column is still unwrapped. */
  min?: number;
  /** Most columns. Defaults to 5, as in Notion. Extras fold into the last one. */
  max?: number;
  /** Divider between columns. Defaults to true. */
  resizable?: boolean;
}

export function columnLimits(options?: ColumnsOptions) {
  const min = Math.max(1, Math.floor(options?.min ?? MIN_COLUMNS));
  const max = Math.max(min, Math.floor(options?.max ?? MAX_COLUMNS));
  return { min, max, resizable: options?.resizable !== false };
}

/** `count` integer widths that sum to 100, larger ones first: 3 → [34, 33, 33]. */
export function evenWidths(count: number): number[] {
  const base = Math.floor(100 / count);
  const extra = 100 - base * count;
  return Array.from({ length: count }, (_, index) => base + (index < extra ? 1 : 0));
}

/** Scales `widths` to integers summing to 100, keeping their proportions. */
export function normalizeWidths(widths: unknown[]): number[] {
  const valid = widths.map((width) => (typeof width === "number" && width > 0 ? width : 0));
  const sum = valid.reduce((a, b) => a + b, 0);
  if (valid.some((width) => width === 0) || sum <= 0) return evenWidths(widths.length);
  const scaled = valid.map((width) => Math.max(1, Math.round((width / sum) * 100)));
  scaled[0] += 100 - scaled.reduce((a, b) => a + b, 0);
  if (scaled[0] >= 1) return scaled;
  // Many tiny columns beside a wide one: raising each to 1 overshoots 100, and the
  // correction above would push the first below 1 ([0.1 ×4, 100] gave [-3, 1, 1, 1, 100]).
  return largestRemainder(valid.map((width) => (width / sum) * 100));
}

/** Integers ≥ 1 summing to 100, as close to `shares` (which sum to 100) as the minimum allows. */
function largestRemainder(shares: number[]): number[] {
  const result = shares.map((share) => Math.max(1, Math.floor(share)));
  let rest = 100 - result.reduce((a, b) => a + b, 0);
  const byRemainder = shares
    .map((share, index) => ({ index, remainder: share - Math.floor(share), raised: Math.floor(share) < 1 }))
    .filter((entry) => !entry.raised)
    .sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; rest > 0 && byRemainder.length > 0; i += 1, rest -= 1) result[byRemainder[i % byRemainder.length]!.index]! += 1;
  while (rest < 0) {
    const largest = result.indexOf(Math.max(...result));
    if (result[largest]! <= 1) break;
    result[largest]! -= 1;
    rest += 1;
  }
  return result;
}

interface RepairAwarenessState {
  blockcnRepair?: { eligible?: boolean };
}

interface AwarenessLike {
  getStates(): Map<number, RepairAwarenessState>;
  setLocalStateField?(field: string, value: unknown): void;
  on?(event: string, callback: () => void): void;
  off?(event: string, callback: () => void): void;
}

interface CollaborationLike {
  name: string;
  options: {
    document?: { clientID?: number } | null;
    fragment?: { doc?: { clientID?: number } | null } | null;
    provider?: { awareness?: AwarenessLike | null } | null;
  };
}

function collaborationExtension(editor: Editor): CollaborationLike | undefined {
  return editor.extensionManager.extensions.find((extension) => extension.name === "collaboration") as
    | CollaborationLike
    | undefined;
}

export function repairAwareness(editor: Editor): AwarenessLike | null | undefined {
  const find = (name: string) =>
    editor.extensionManager.extensions.find((extension) => extension.name === name) as CollaborationLike | undefined;
  return find("collaborationCaret")?.options.provider?.awareness ?? find("collaboration")?.options.provider?.awareness;
}

/** Editable and not locked: the only clients that may repair a shared layout. */
export function repairEligible(editor: Editor): boolean {
  return editor.isEditable && !isEditorLocked(editor.state);
}

function yjsClientId(collab: CollaborationLike): number | null {
  const doc = collab.options.document ?? collab.options.fragment?.doc;
  return typeof doc?.clientID === "number" ? doc.clientID : null;
}

let warnedMissingDoc = false;

/**
 * Whether this client repairs layouts that arrived from collaborators.
 * The leader is the lowest clientID among awareness states with
 * `blockcnRepair.eligible === true`. A read-only or locked client never
 * leads and never repairs. The Y.Doc comes from `document`, or from
 * `fragment.doc` when collaboration was configured with a fragment only.
 * If neither resolves, this client repairs locally and warns once.
 */
export function isLayoutRepairLeader(editor: Editor): boolean {
  if (!repairEligible(editor)) return false;
  const collab = collaborationExtension(editor);
  if (!collab) return false;
  const own = yjsClientId(collab);
  if (own == null) {
    if (!warnedMissingDoc) {
      warnedMissingDoc = true;
      console.warn(
        "blockcn: column layout repair could not resolve a Y.Doc clientID from document or fragment; repairing locally.",
      );
    }
    return true;
  }
  const awareness = repairAwareness(editor);
  if (!awareness) return false;
  const ids = [...awareness.getStates()]
    .filter(([, state]) => state?.blockcnRepair?.eligible === true)
    .map(([id]) => id);
  if (!ids.includes(own)) ids.push(own);
  return Math.min(...ids) === own;
}

/**
 * Fixes layouts the schema alone can't keep valid when content arrives from
 * outside (setContent, JSON import, older documents): a lone column is
 * unwrapped, columns past the limit are folded into the last one, and widths
 * are rescaled to sum to 100. Returns whether it changed anything.
 */
/** Same rules as `normalizeColumns`, on JSON, so the content check sees a valid layout. */
function repairColumnsJson(json: JSONContent, limits: { min: number; max: number }): JSONContent[] {
  const content = json.content?.flatMap((child) => repairColumnsJson(child, limits));
  const node = content ? { ...json, content } : json;
  if (node.type !== "columns" || !node.content) return [node];
  if (node.content.length === 0) return [];
  if (node.content.length === 1 && limits.min > 1) return node.content[0]?.content ?? [];
  let columns = node.content;
  while (columns.length > 1 && columns.length < limits.min) {
    columns = [...columns, { type: "column", content: [{ type: "paragraph" }] }];
  }
  if (columns.length > limits.max) {
    const kept = columns.slice(0, limits.max - 1);
    const rest = columns.slice(limits.max - 1);
    const merged = rest.flatMap((column) => column.content ?? []);
    const host = rest[0] ?? { type: "column" };
    columns = [...kept, { ...host, content: merged }];
  }
  const widths = normalizeWidths(columns.map((column) => column.attrs?.width));
  return [
    {
      ...node,
      content: columns.map((column, index) => ({
        ...column,
        attrs: { ...column.attrs, width: widths[index] },
      })),
    },
  ];
}

registerContentPreparer((json, editor) => {
  const options = editor?.extensionManager.extensions.find((entry) => entry.name === "columns")?.options;
  const repaired = repairColumnsJson(json, columnLimits(options))[0];
  return repaired ?? { type: "doc", content: [] };
});

export function normalizeColumns(
  tr: Transaction,
  from: number,
  to: number,
  limits: { min: number; max: number } = { min: MIN_COLUMNS, max: MAX_COLUMNS },
): boolean {
  const fixes: number[] = [];
  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name !== "columns") return true;
    fixes.push(pos);
    return true;
  });
  let changed = false;
  // Positions are in tr.doc as it is now; map them only through the steps this call adds
  // (the caller may already have used this transaction for another range).
  const firstStep = tr.steps.length;
  // Last first, so earlier positions stay valid.
  for (const pos of fixes.reverse()) {
    const currentPos = tr.mapping.slice(firstStep).map(pos, 1);
    const node = tr.doc.nodeAt(currentPos);
    if (!node || node.type.name !== "columns") continue;
    const { schema } = tr.doc.type;
    if (node.childCount === 0) {
      tr.delete(currentPos, currentPos + node.nodeSize);
      changed = true;
      continue;
    }
    if (node.childCount === 1 && limits.min > 1) {
      tr.replaceWith(currentPos, currentPos + node.nodeSize, node.child(0).content);
      changed = true;
      continue;
    }
    let children: PMNode[] = [];
    node.forEach((child) => children.push(child));
    while (children.length > 1 && children.length < limits.min) {
      children.push(schema.nodes.column.create({ width: 1 }, schema.nodes.paragraph.create()));
    }
    if (children.length > limits.max) {
      const kept = children.slice(0, limits.max - 1);
      const rest = children.slice(limits.max - 1);
      const merged = rest.reduce<PMNode[]>((acc, child) => {
        child.forEach((block) => acc.push(block));
        return acc;
      }, []);
      children = [...kept, schema.nodes.column.create(rest[0].attrs, merged)];
    }
    const widths = children.map((child) => child.attrs.width);
    const fixed = normalizeWidths(widths);
    const widthsChanged = fixed.some((width, index) => width !== widths[index]);
    if (children.length === node.childCount && !widthsChanged) continue;
    if (children.length === node.childCount) {
      // Only widths changed: set them in place, so the caret and other mapped positions stay put.
      let childPos = currentPos + 1;
      node.forEach((child, _offset, index) => {
        if (child.attrs.width !== fixed[index]) tr.setNodeAttribute(childPos, "width", fixed[index]);
        childPos += child.nodeSize;
      });
      changed = true;
      continue;
    }
    const next = node.type.create(
      node.attrs,
      children.map((child, index) => child.type.create({ ...child.attrs, width: fixed[index] }, child.content, child.marks)),
    );
    tr.replaceWith(currentPos, currentPos + node.nodeSize, next);
    changed = true;
  }
  return changed;
}
