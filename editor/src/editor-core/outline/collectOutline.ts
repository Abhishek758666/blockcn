import type { Node as PMNode } from "@tiptap/pm/model";
import { readOutlineRole } from "@/editor-core/outline/OutlineRole";

export const OUTLINE_LEVELS_KEY = "blockcn.outline.levels";

export const HEADING_LEVELS = [1, 2, 3, 4] as const;

export type HeadingLevel = (typeof HEADING_LEVELS)[number];

const DEFAULT_LEVELS: HeadingLevel[] = [1, 2];

export interface OutlineItem {
  pos: number;
  text: string;
  depth: number;
  id: string;
}

export function isHeadingLevel(value: unknown): value is HeadingLevel {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

/** Viewer preference. A missing key uses H1 and H2; an explicit empty list is kept. */
export function readOutlineLevels(): HeadingLevel[] {
  if (typeof localStorage === "undefined") return [...DEFAULT_LEVELS];
  try {
    const raw = localStorage.getItem(OUTLINE_LEVELS_KEY);
    if (raw == null) return [...DEFAULT_LEVELS];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_LEVELS];
    return parsed.filter(isHeadingLevel);
  } catch {
    return [...DEFAULT_LEVELS];
  }
}

export function writeOutlineLevels(levels: readonly HeadingLevel[]) {
  localStorage.setItem(OUTLINE_LEVELS_KEY, JSON.stringify(levels));
}

function includedHeadingLevel(
  node: PMNode,
  enabled: ReadonlySet<number>,
): HeadingLevel | null {
  if (node.type.name !== "heading" || readOutlineRole(node) != null) return null;
  const level = node.attrs.level;
  return isHeadingLevel(level) && enabled.has(level) ? level : null;
}

/**
 * Top-level blocks only. Included headings nest under the nearest earlier
 * heading of a smaller level. A pinned section acts as that top level; a
 * pinned subsection hangs under the open section and does not become a parent.
 */
export function collectOutline(
  doc: PMNode,
  levels: readonly HeadingLevel[],
): OutlineItem[] {
  const enabled = new Set(levels);
  const topLevel = enabled.size > 0 ? Math.min(...enabled) : 1;
  const items: OutlineItem[] = [];
  const stack: number[] = [];

  doc.forEach((node, pos) => {
    const pinned = readOutlineRole(node);
    const headingLevel = includedHeadingLevel(node, enabled);
    if (!pinned && headingLevel == null) return;

    const text = node.textContent.trim() || "Untitled";
    const id = String(pos);

    if (pinned === "item") {
      items.push({
        pos,
        text,
        depth: stack.length === 0 ? 0 : stack.length,
        id,
      });
      return;
    }

    const level = pinned === "section" ? topLevel : headingLevel!;
    while (stack.length > 0 && stack[stack.length - 1]! >= level) {
      stack.pop();
    }
    items.push({ pos, text, depth: stack.length, id });
    stack.push(level);
  });

  return items;
}

/** True when the document has a heading or a pinned block, even if filters hide them. */
export function documentHasOutlineSource(doc: PMNode): boolean {
  let found = false;
  doc.forEach((node) => {
    if (found) return;
    if (node.type.name === "heading" || readOutlineRole(node)) found = true;
  });
  return found;
}
