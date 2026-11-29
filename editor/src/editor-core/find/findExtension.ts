import { Extension } from "@tiptap/core";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { editsAreTracked, NOT_AN_EDIT_META } from "../changeMeta";
import { bindShortcuts, resolveShortcuts, type ResolvedShortcuts } from "../commands/shortcuts";
import { isEditorLocked } from "../lock/EditorLock";
import { isAnnotationMark } from "../schema/codeBlock";
import { TOGGLE_OPEN_META } from "../schema/toggleBlock";
import { documentWithHits, searchDocument, searchTextblock, type FindHit, type FindQuery } from "./findMatch";

/** How long an edit waits before the open panel scans the document again. */
export const FIND_REFRESH_MS = 150;

export const FIND_META = "blockcnFind";

export const findPluginKey = new PluginKey<FindState>("findReplace");

export interface FindState extends FindQuery {
  open: boolean;
  showReplace: boolean;
  matches: FindHit[];
  index: number;
  error: "invalid" | null;
  capped: boolean;
  restore: { from: number; to: number } | null;
  focus: number;
  decorations: DecorationSet;
}

const CLOSED: FindState = {
  open: false,
  showReplace: false,
  query: "",
  replacement: "",
  caseSensitive: false,
  wholeWord: false,
  regex: false,
  matches: [],
  index: 0,
  error: null,
  capped: false,
  restore: null,
  focus: 0,
  decorations: DecorationSet.empty,
};

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    findReplace: {
      openFind: () => ReturnType;
      openReplace: () => ReturnType;
      /** Closes the panel and restores the selection from when it opened. */
      closeFind: () => ReturnType;
      setFindQuery: (query: string) => ReturnType;
      setFindReplacement: (replacement: string) => ReturnType;
      setFindOptions: (options: Partial<Pick<FindQuery, "caseSensitive" | "wholeWord" | "regex">>) => ReturnType;
      findNext: () => ReturnType;
      findPrevious: () => ReturnType;
      replaceCurrent: () => ReturnType;
      replaceAll: () => ReturnType;
    };
  }
}

function queryOf(state: FindState): FindQuery {
  return {
    query: state.query,
    replacement: state.replacement,
    caseSensitive: state.caseSensitive,
    wholeWord: state.wholeWord,
    regex: state.regex,
  };
}

function decorate(doc: EditorState["doc"], state: FindState): DecorationSet {
  if (!state.open || state.matches.length === 0) return DecorationSet.empty;
  return DecorationSet.create(
    doc,
    state.matches.map((match, index) =>
      Decoration.inline(match.from, match.to, {
        class: index === state.index ? "blockcn-find-match is-current" : "blockcn-find-match",
      }),
    ),
  );
}

function withScan(state: FindState, doc: EditorState["doc"], patch: Partial<FindState>): FindState {
  const next = { ...state, ...patch };
  const scan = next.query ? searchDocument(doc, queryOf(next)) : { matches: [], error: null, capped: false };
  const index = scan.matches.length === 0 ? 0 : Math.min(next.index, scan.matches.length - 1);
  const merged = { ...next, matches: scan.matches, error: scan.error, capped: scan.capped, index };
  return { ...merged, decorations: decorate(doc, merged) };
}

function mapMatches(matches: FindHit[], mapping: Transaction["mapping"]): FindHit[] {
  const next: FindHit[] = [];
  for (const match of matches) {
    const from = mapping.map(match.from, 1);
    const to = mapping.map(match.to, -1);
    if (from < to) next.push({ ...match, from, to });
  }
  return next;
}

function reveal(tr: Transaction, match: FindHit) {
  const $pos = tr.doc.resolve(Math.max(1, Math.min(match.from, tr.doc.content.size)));
  const opens: { pos: number; open: boolean }[] = [];
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    if ($pos.node(depth).type.name === "toggle") opens.push({ pos: $pos.before(depth), open: true });
  }
  if (opens.length) tr.setMeta(TOGGLE_OPEN_META, opens);
  try {
    tr.setSelection(TextSelection.create(tr.doc, match.from, match.to));
  } catch {
    tr.setSelection(TextSelection.near($pos));
  }
  tr.scrollIntoView();
}

function housekeeping(tr: Transaction) {
  tr.setMeta(NOT_AN_EDIT_META, true);
  tr.setMeta("addToHistory", false);
  // A selection-only transaction still triggers the trailing paragraph when
  // the document does not already end in one.
  tr.setMeta("skipTrailingNode", true);
  return tr;
}

/**
 * Replace All makes one step per match up to this many matches. Every step
 * runs each plugin's per-step work, which is too slow for thousands of them.
 */
const STEP_PER_MATCH_LIMIT = 300;

/** Where `pos` lands once every hit is replaced. A position inside a hit goes to the end of its replacement. */
function mapAcrossHits(sorted: readonly FindHit[], pos: number): number {
  let delta = 0;
  for (const hit of sorted) {
    if (hit.to <= pos) delta += hit.next.length - (hit.to - hit.from);
    else if (hit.from < pos) return hit.from + delta + hit.next.length;
    else break;
  }
  return pos + delta;
}

function canReplace(state: EditorState, editor: { isEditable: boolean }): boolean {
  return editor.isEditable && !isEditorLocked(state);
}

/**
 * Find and replace. The panel stays closed until a shortcut or command opens
 * it, and a closed panel does no work on the keystroke path. Document edits
 * while it is open wait {@link FIND_REFRESH_MS} before scanning again.
 */
export const FindReplace = Extension.create<{ shortcuts: ResolvedShortcuts }>({
  name: "findReplace",

  addOptions() {
    return { shortcuts: resolveShortcuts() };
  },

  addCommands() {
    const dispatchFind = (
      state: EditorState,
      dispatch: ((tr: Transaction) => void) | undefined,
      build: (current: FindState, tr: Transaction) => FindState,
      edit: boolean,
    ) => {
      const current = findPluginKey.getState(state);
      if (!current) return false;
      if (!dispatch) return true;
      const tr = state.tr;
      const next = build(current, tr);
      tr.setMeta(FIND_META, next);
      if (!edit) housekeeping(tr);
      dispatch(tr);
      return true;
    };

    return {
      openFind: () => ({ state, dispatch }) =>
        dispatchFind(state, dispatch, (current, tr) => {
          const restore = current.open ? current.restore : { from: state.selection.from, to: state.selection.to };
          const next = withScan(current, tr.doc, { open: true, restore, focus: current.focus + 1 });
          const match = next.matches[next.index];
          if (match && !next.error) reveal(tr, match);
          return next;
        }, false),
      openReplace: () => ({ state, dispatch }) =>
        dispatchFind(state, dispatch, (current, tr) => {
          const restore = current.open ? current.restore : { from: state.selection.from, to: state.selection.to };
          const next = withScan(current, tr.doc, {
            open: true,
            showReplace: true,
            restore,
            focus: current.focus + 1,
          });
          const match = next.matches[next.index];
          if (match && !next.error) reveal(tr, match);
          return next;
        }, false),
      closeFind: () => ({ state, dispatch }) => {
        const current = findPluginKey.getState(state);
        if (!current?.open) return false;
        if (!dispatch) return true;
        const tr = housekeeping(state.tr);
        const restore = current.restore;
        if (restore) {
          const max = tr.doc.content.size;
          const from = Math.max(1, Math.min(restore.from, max));
          const to = Math.max(from, Math.min(restore.to, max));
          try {
            tr.setSelection(TextSelection.create(tr.doc, from, to));
          } catch {
            tr.setSelection(TextSelection.near(tr.doc.resolve(from)));
          }
        }
        tr.setMeta(FIND_META, { ...current, open: false, matches: [], index: 0, error: null, capped: false, restore: null, decorations: DecorationSet.empty });
        dispatch(tr);
        return true;
      },
      setFindQuery: (query) => ({ state, dispatch }) =>
        dispatchFind(state, dispatch, (current, tr) => {
          const next = withScan(current, tr.doc, { query, index: 0 });
          const match = next.matches[0];
          if (match && !next.error) reveal(tr, match);
          return next;
        }, false),
      setFindReplacement: (replacement) => ({ state, dispatch }) =>
        dispatchFind(state, dispatch, (current, tr) => withScan(current, tr.doc, { replacement, index: current.index }), false),
      setFindOptions: (options) => ({ state, dispatch }) =>
        dispatchFind(state, dispatch, (current, tr) => {
          const next = withScan(current, tr.doc, { ...options, index: 0 });
          const match = next.matches[0];
          if (match && !next.error) reveal(tr, match);
          return next;
        }, false),
      findNext: () => ({ state, dispatch }) =>
        dispatchFind(state, dispatch, (current, tr) => {
          if (!current.matches.length || current.error) return current;
          const index = (current.index + 1) % current.matches.length;
          const match = current.matches[index];
          if (match) reveal(tr, match);
          return { ...current, index, decorations: decorate(tr.doc, { ...current, index }) };
        }, false),
      findPrevious: () => ({ state, dispatch }) =>
        dispatchFind(state, dispatch, (current, tr) => {
          if (!current.matches.length || current.error) return current;
          const index = (current.index - 1 + current.matches.length) % current.matches.length;
          const match = current.matches[index];
          if (match) reveal(tr, match);
          return { ...current, index, decorations: decorate(tr.doc, { ...current, index }) };
        }, false),
      replaceCurrent: () => ({ editor, state, dispatch }) => {
        const current = findPluginKey.getState(state);
        const match = current?.matches[current.index];
        if (!current?.open || !match || current.error || !canReplace(state, editor)) return false;
        if (state.doc.textBetween(match.from, match.to) !== match.text) return false;
        // The stored text can still read as the old word after a character was
        // typed against it. Re-run the query, so a whole-word or lookaround
        // match that is no longer one is left alone.
        const $pos = state.doc.resolve(match.from);
        if ($pos.depth < 1 || !$pos.parent.isTextblock) return false;
        const live = searchTextblock($pos.parent, $pos.before(), queryOf(current));
        if (!live.some((hit) => hit.from === match.from && hit.to === match.to)) return false;
        if (!dispatch) return true;
        const tr = state.tr.insertText(match.next, match.from, match.to);
        const next = withScan(current, tr.doc, { index: current.index });
        const following = next.matches[next.index];
        if (following && !next.error) reveal(tr, following);
        tr.setMeta(FIND_META, { ...next, decorations: decorate(tr.doc, next) });
        dispatch(tr);
        return true;
      },
      replaceAll: () => ({ editor, state, dispatch }) => {
        const current = findPluginKey.getState(state);
        if (!current?.open || current.error || !canReplace(state, editor)) return false;
        const hits = searchDocument(state.doc, queryOf(current), Number.POSITIVE_INFINITY);
        if (!hits.matches.length || hits.error) return false;
        if (!dispatch) return true;
        const tr = state.tr;
        const sorted = [...hits.matches].sort((a, b) => a.from - b.from);
        // While edits are tracked (suggesting mode) every match is its own step, however many,
        // or the batch below would be recorded as one replacement of the whole range.
        if (sorted.length <= STEP_PER_MATCH_LIMIT || editsAreTracked(state)) {
          // One step per match, last first so earlier positions hold. Each is an
          // ordinary text edit, so suggesting mode tracks it and the caret maps.
          // The new text takes the marks of the text where the match starts.
          for (const hit of sorted.reverse()) {
            // Formatting carries over; annotations such as tracked changes do not, or text
            // replaced inside someone's deletion would be deleted when that is accepted.
            const marks = (state.doc.nodeAt(hit.from)?.marks ?? []).filter((mark) => !isAnnotationMark(mark));
            if (hit.next) tr.replaceWith(hit.from, hit.to, state.schema.text(hit.next, marks));
            else tr.delete(hit.from, hit.to);
          }
        } else {
          // Thousands of steps are slow to apply, so one step covers the first
          // match to the last. Nothing outside that range moves; the caret is
          // mapped by hand, since the step would send it to the range's end.
          const first = sorted[0]!;
          const last = sorted[sorted.length - 1]!;
          const delta = sorted.reduce((sum, hit) => sum + hit.next.length - (hit.to - hit.from), 0);
          const updated = documentWithHits(state.doc, sorted);
          tr.replace(first.from, last.to, updated.slice(first.from, last.to + delta));
          const { from, to } = state.selection;
          if (state.selection instanceof TextSelection) {
            tr.setSelection(TextSelection.create(tr.doc, mapAcrossHits(sorted, from), mapAcrossHits(sorted, to)));
          }
        }
        const scan = searchDocument(tr.doc, queryOf(current));
        const next = { ...current, matches: scan.matches, index: 0, error: scan.error, capped: scan.capped };
        tr.setMeta(FIND_META, { ...next, decorations: decorate(tr.doc, next) });
        dispatch(tr);
        return true;
      },
    };
  },

  addKeyboardShortcuts() {
    return bindShortcuts(this.options.shortcuts, {
      find: () => this.editor.commands.openFind(),
      replace: () => this.editor.commands.openReplace(),
    });
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin<FindState>({
        key: findPluginKey,
        state: {
          init: () => CLOSED,
          apply(tr, prev) {
            const meta = tr.getMeta(FIND_META) as FindState | undefined;
            if (meta) return { ...meta, decorations: meta.decorations ?? decorate(tr.doc, meta) };
            if (!prev.open) return prev;
            if (!tr.docChanged) return prev;
            const matches = mapMatches(prev.matches, tr.mapping);
            const index = matches.length === 0 ? 0 : Math.min(prev.index, matches.length - 1);
            const next = { ...prev, matches, index };
            return { ...next, decorations: decorate(tr.doc, next) };
          },
        },
        props: {
          decorations(state) {
            return findPluginKey.getState(state)?.decorations ?? DecorationSet.empty;
          },
          handleKeyDown(view, event) {
            if (event.key !== "Escape") return false;
            if (!findPluginKey.getState(view.state)?.open) return false;
            return editor.commands.closeFind();
          },
        },
        view() {
          let timer = 0;
          let destroyed = false;
          const refresh = (editorView: EditorView) => {
            const current = findPluginKey.getState(editorView.state);
            if (!current?.open || !current.query) return;
            const scan = searchDocument(editorView.state.doc, queryOf(current));
            const latest = findPluginKey.getState(editorView.state);
            if (!latest || latest.query !== current.query || latest.focus !== current.focus) return;
            const index = scan.matches.length === 0 ? 0 : Math.min(latest.index, scan.matches.length - 1);
            const next = { ...latest, matches: scan.matches, error: scan.error, capped: scan.capped, index };
            const tr = housekeeping(editorView.state.tr);
            tr.setMeta(FIND_META, { ...next, decorations: decorate(tr.doc, next) });
            editorView.dispatch(tr);
          };
          return {
            update(editorView, previous) {
              if (destroyed || editorView.state.doc.eq(previous.doc)) return;
              const current = findPluginKey.getState(editorView.state);
              if (!current?.open || !current.query) return;
              window.clearTimeout(timer);
              timer = window.setTimeout(() => {
                if (!destroyed) refresh(editorView);
              }, FIND_REFRESH_MS);
            },
            destroy() {
              destroyed = true;
              window.clearTimeout(timer);
            },
          };
        },
      }),
    ];
  },
});
