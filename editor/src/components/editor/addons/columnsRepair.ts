import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { Transaction } from "@tiptap/pm/state";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";

export const MIN_COLUMNS = 2;
export const MAX_COLUMNS = 4;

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
  return scaled;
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
 * unwrapped, columns past the fourth are folded into the fourth, and widths
 * are rescaled to sum to 100. Returns whether it changed anything.
 */
export function normalizeColumns(tr: Transaction, from: number, to: number): boolean {
  const fixes: { pos: number; node: PMNode }[] = [];
  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name !== "columns") return true;
    fixes.push({ pos, node });
    return true;
  });
  let changed = false;
  // Last first, so earlier positions stay valid.
  for (const { pos, node } of fixes.reverse()) {
    const { schema } = tr.doc.type;
    if (node.childCount === 0) {
      tr.delete(pos, pos + node.nodeSize);
      changed = true;
      continue;
    }
    if (node.childCount === 1) {
      tr.replaceWith(pos, pos + node.nodeSize, node.child(0).content);
      changed = true;
      continue;
    }
    let children: PMNode[] = [];
    node.forEach((child) => children.push(child));
    if (children.length > MAX_COLUMNS) {
      const kept = children.slice(0, MAX_COLUMNS - 1);
      const rest = children.slice(MAX_COLUMNS - 1);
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
    const next = node.type.create(
      node.attrs,
      children.map((child, index) => child.type.create({ ...child.attrs, width: fixed[index] }, child.content, child.marks)),
    );
    tr.replaceWith(pos, pos + node.nodeSize, next);
    changed = true;
  }
  return changed;
}
