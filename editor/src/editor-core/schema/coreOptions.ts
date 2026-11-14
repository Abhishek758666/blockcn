/**
 * Which core blocks `createEditorExtensions` installs.
 * Omit a key for the default, pass `false` to leave it out, or pass options
 * to configure it. `heading.levels` defaults to `[1, 2, 3, 4]` and accepts 1–6.
 */
export interface CoreOptions {
  heading?: false | { levels?: HeadingLevel[] };
  callout?: false | Record<string, never>;
  toggle?: false | Record<string, never>;
  codeBlock?: false | Record<string, never>;
  taskList?: false | { nested?: boolean };
  blockquote?: false | Record<string, never>;
  horizontalRule?: false | Record<string, never>;
  color?: false | Record<string, never>;
  highlight?: false | { multicolor?: boolean };
  textAlign?: false | { types?: string[]; alignments?: string[] };
  subscript?: false | Record<string, never>;
  superscript?: false | Record<string, never>;
  bulletList?: false | Record<string, never>;
  orderedList?: false | Record<string, never>;
  /** `false` leaves out find and replace. Omit it to install both. */
  findReplace?: false;
  /**
   * `false` leaves out word and character counts. `limit` refuses typing and
   * paste that would grow past a character count or a word count.
   */
  documentStats?: false | { limit?: { characters: number } | { words: number } };
}

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export const DEFAULT_HEADING_LEVELS: readonly HeadingLevel[] = [1, 2, 3, 4];

const DEFAULT_ALIGNMENTS = ["left", "center", "right", "justify", "start", "end"];

/** Block types that take text alignment when that node is in the schema. */
const DEFAULT_ALIGN_TYPES = ["heading", "paragraph", "blockquote", "callout", "listItem", "taskItem"];

export interface ResolvedCore {
  heading: false | { levels: HeadingLevel[] };
  callout: boolean;
  toggle: boolean;
  codeBlock: boolean;
  taskList: false | { nested: boolean };
  blockquote: boolean;
  horizontalRule: boolean;
  color: boolean;
  highlight: false | { multicolor: boolean };
  textAlign: false | { types: string[]; alignments: string[] };
  subscript: boolean;
  superscript: boolean;
  bulletList: boolean;
  orderedList: boolean;
  findReplace: boolean;
  documentStats: false | { limit?: { characters: number } | { words: number } };
  /** StarterKit option objects for keys the caller configured. `false` removes the extension. */
  starter: {
    blockquote?: false | Record<string, never>;
    horizontalRule?: false | Record<string, never>;
    bulletList?: false | Record<string, never>;
    orderedList?: false | Record<string, never>;
  };
}

/** Levels in 1–6, de-duplicated and sorted. An empty list means no heading. */
export function normalizeHeadingLevels(levels: readonly number[] | undefined): HeadingLevel[] {
  const source = levels ?? DEFAULT_HEADING_LEVELS;
  const next = new Set<HeadingLevel>();
  for (const level of source) {
    if (level === 1 || level === 2 || level === 3 || level === 4 || level === 5 || level === 6) next.add(level);
  }
  return [...next].sort((a, b) => a - b);
}

function enabled(value: false | object | undefined): boolean {
  return value !== false;
}

/** `false` removes a StarterKit piece. An empty object keeps its defaults. */
function starterValue(value: false | Record<string, never> | undefined): false | Record<string, never> | undefined {
  if (value === false) return false;
  if (value && Object.keys(value).length > 0) return value;
  return undefined;
}

export function resolveCore(core: CoreOptions = {}): ResolvedCore {
  const levels = core.heading === false ? [] : normalizeHeadingLevels(core.heading?.levels);
  const heading = levels.length ? { levels } : false;
  const blockquote = enabled(core.blockquote);
  const callout = enabled(core.callout);
  const taskList = core.taskList === false ? false : { nested: core.taskList?.nested ?? true };
  const bulletList = enabled(core.bulletList);
  const orderedList = enabled(core.orderedList);
  const textAlign =
    core.textAlign === false
      ? false
      : {
          types: (core.textAlign?.types ?? DEFAULT_ALIGN_TYPES).filter((type) => {
            if (type === "heading") return heading !== false;
            if (type === "blockquote") return blockquote;
            if (type === "callout") return callout;
            if (type === "listItem") return bulletList || orderedList;
            if (type === "taskItem") return taskList !== false;
            return true;
          }),
          alignments: core.textAlign?.alignments ?? [...DEFAULT_ALIGNMENTS],
        };
  return {
    heading,
    callout,
    toggle: enabled(core.toggle),
    codeBlock: enabled(core.codeBlock),
    taskList,
    blockquote,
    horizontalRule: enabled(core.horizontalRule),
    color: enabled(core.color),
    highlight: core.highlight === false ? false : { multicolor: core.highlight?.multicolor ?? true },
    textAlign: textAlign && textAlign.types.length ? textAlign : false,
    subscript: enabled(core.subscript),
    superscript: enabled(core.superscript),
    bulletList,
    orderedList,
    findReplace: core.findReplace !== false,
    documentStats: core.documentStats === false ? false : { limit: core.documentStats?.limit },
    starter: {
      blockquote: starterValue(core.blockquote),
      horizontalRule: starterValue(core.horizontalRule),
      bulletList: starterValue(core.bulletList),
      orderedList: starterValue(core.orderedList),
    },
  };
}
