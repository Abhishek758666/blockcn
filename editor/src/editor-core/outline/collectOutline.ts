import type { Node as PMNode } from "@tiptap/pm/model";
import { readOutlineRole } from "./OutlineRole";

export const OUTLINE_LEVELS_KEY = "blockcn.outline.levels";

export const HEADING_LEVELS = [1, 2, 3, 4] as const;

export type HeadingLevel = (typeof HEADING_LEVELS)[number];

const DEFAULT_LEVELS: HeadingLevel[] = [1, 2];

export interface OutlineItem {
  pos: number;
  /** The block's text, or "Untitled" when it has none (see `untitled`). */
  text: string;
  /** True when the block has no text; UIs show their own word for "Untitled". */
  untitled?: boolean;
  depth: number;
  id: string;
}

export function isHeadingLevel(value: unknown): value is HeadingLevel {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

/**
 * The levels a contents block lists: the levels the toc add-on was configured
 * with, or the viewer's outline levels when it was not.
 */
export function tocLevels(editor: { extensionManager?: { extensions: readonly { name: string; options?: unknown }[] } } | null | undefined): HeadingLevel[] {
  const options = editor?.extensionManager?.extensions.find((entry) => entry.name === "tocBlock")?.options as
    | { levels?: unknown }
    | undefined;
  return Array.isArray(options?.levels) ? options.levels.filter(isHeadingLevel) : readOutlineLevels();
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

/*
 * A tiny external store over the preference, so every reader (OutlineNav,
 * table-of-contents blocks, …) updates as soon as one of them changes it,
 * including from another tab. Read it with `useSyncExternalStore(
 * subscribeOutlineLevels, getOutlineLevels)`.
 */
const levelListeners = new Set<() => void>();
let levelsSnapshot: HeadingLevel[] | null = null;

function emitLevels() {
  levelsSnapshot = null;
  for (const listener of [...levelListeners]) listener();
}

function onStorage(event: StorageEvent) {
  if (event.key === null || event.key === OUTLINE_LEVELS_KEY) emitLevels();
}

/** The current levels; the same array until they change. */
export function getOutlineLevels(): HeadingLevel[] {
  levelsSnapshot ??= readOutlineLevels();
  return levelsSnapshot;
}

export function subscribeOutlineLevels(listener: () => void): () => void {
  if (levelListeners.size === 0 && typeof window !== "undefined") window.addEventListener("storage", onStorage);
  levelListeners.add(listener);
  return () => {
    levelListeners.delete(listener);
    if (levelListeners.size === 0 && typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

export function writeOutlineLevels(levels: readonly HeadingLevel[]) {
  try {
    localStorage.setItem(OUTLINE_LEVELS_KEY, JSON.stringify(levels));
  } catch {
    // Storage can be unavailable (private mode); keep the change for this page.
  }
  emitLevels();
  levelsSnapshot = [...levels];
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
 * Every block in document order, including headings inside columns, toggles,
 * callouts and quotes (atoms and textblocks aren't descended into). Included
 * headings nest under the nearest earlier heading of a smaller level. A pinned
 * section acts as that top level; a pinned subsection hangs under the open
 * section and does not become a parent.
 */
export function collectOutline(
  doc: PMNode,
  levels: readonly HeadingLevel[],
): OutlineItem[] {
  const enabled = new Set(levels);
  const topLevel = enabled.size > 0 ? Math.min(...enabled) : 1;
  const items: OutlineItem[] = [];
  const stack: number[] = [];

  doc.descendants((node, pos) => {
    // Nothing to find inside an atom or a textblock.
    const descend = !node.isAtom && !node.isTextblock;
    const pinned = readOutlineRole(node);
    const headingLevel = includedHeadingLevel(node, enabled);
    if (!pinned && headingLevel == null) return descend;

    const untitled = !node.textContent.trim();
    const text = node.textContent.trim() || "Untitled";
    const id = String(pos);

    if (pinned === "item") {
      items.push({
        pos,
        text,
        depth: stack.length === 0 ? 0 : stack.length,
        id,
        ...(untitled ? { untitled } : {}),
      });
      return descend;
    }

    const level = pinned === "section" ? topLevel : headingLevel!;
    while (stack.length > 0 && stack[stack.length - 1]! >= level) {
      stack.pop();
    }
    items.push({ pos, text, depth: stack.length, id, ...(untitled ? { untitled } : {}) });
    stack.push(level);
    return descend;
  });

  return items;
}

/** True when the document has a heading or a pinned block, even if filters hide them. */
export function documentHasOutlineSource(doc: PMNode): boolean {
  let found = false;
  doc.descendants((node) => {
    if (found) return false;
    if (node.type.name === "heading" || readOutlineRole(node)) found = true;
    return !found && !node.isAtom && !node.isTextblock;
  });
  return found;
}
