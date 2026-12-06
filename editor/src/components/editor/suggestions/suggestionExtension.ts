import { Extension, type Editor, type JSONContent } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { TRACKS_EDITS } from "../../../editor-core/changeMeta";
import { isEditorLocked } from "../../../editor-core/lock/EditorLock";
import { applySuggestions } from "./suggestionApply";
import { blockSuggestionDecorations, suggestionItems } from "./suggestionModel";
import { SuggestionDelete, SuggestionInsert } from "./suggestionMarks";
import { isTrackedEdit, trackSuggestions } from "./suggestionTrack";
import { suggestionCards } from "./suggestionUi";
import "./SuggestionCards";
import {
  SUGGESTION_META,
  SUGGESTION_MODE_META,
  type SuggestionAuthor,
  type SuggestionMode,
} from "./suggestionTypes";
import "./suggestions.css";

export interface SuggestionsOptions {
  /** The person suggested edits are attributed to. `null` applies edits directly. */
  getCurrentUser: (editor: Editor) => SuggestionAuthor | null;
  /** Starting mode. Default `editing`, so installing the add-on does not change typing. */
  mode?: SuggestionMode;
}

interface SuggestionPluginState {
  mode: SuggestionMode;
}

export const suggestionPluginKey = new PluginKey<SuggestionPluginState>("blockcnSuggestions");

export interface SuggestionsStorage {
  options: SuggestionsOptions | null;
  /** Returns the card list, once the suggestions UI module has loaded. */
  cards: (props?: { embedded?: boolean }) => ReturnType<typeof suggestionCards>;
}

declare module "@tiptap/core" {
  interface Storage {
    suggestions: SuggestionsStorage;
  }
  interface Commands<ReturnType> {
    suggestions: {
      setSuggestionMode: (mode: SuggestionMode) => ReturnType;
      acceptSuggestion: (id: string) => ReturnType;
      rejectSuggestion: (id: string) => ReturnType;
      acceptAllSuggestions: () => ReturnType;
      rejectAllSuggestions: () => ReturnType;
    };
  }
}

function stripNullSuggestion(json: JSONContent): JSONContent {
  if (json.attrs && "suggestion" in json.attrs && json.attrs.suggestion == null) {
    const rest = { ...json.attrs };
    delete rest.suggestion;
    json.attrs = Object.keys(rest).length ? rest : undefined;
  }
  json.content?.forEach(stripNullSuggestion);
  return json;
}

let warnedMissingUser = false;

function warnMissingUser() {
  if (warnedMissingUser || process.env.NODE_ENV === "production") return;
  warnedMissingUser = true;
  console.warn("suggestions() requires getCurrentUser.");
}

function copiedSuggestionSplitPos(previous: EditorState["selection"], state: EditorState): number | null {
  if (!previous.empty) return null;
  const encoded = typeof previous.$from.parent.attrs.suggestion === "string" ? previous.$from.parent.attrs.suggestion : null;
  if (!previous.$from.parent.isTextblock || !encoded) return null;
  if (previous.$from.parentOffset <= 0 || previous.$from.parentOffset >= previous.$from.parent.content.size) return null;
  if (!state.selection.$from.parent.isTextblock || state.selection.$from.depth === 0) return null;
  const pos = state.selection.$from.before(state.selection.$from.depth);
  const $pos = state.doc.resolve(pos);
  const left = $pos.nodeBefore;
  const right = $pos.nodeAfter;
  if (!left?.isTextblock || !right?.isTextblock) return null;
  if (left.type !== right.type) return null;
  if (left.attrs.suggestion !== encoded || right.attrs.suggestion !== encoded) return null;
  return pos;
}

export function suggestionsOf(editor: Editor | null | undefined): SuggestionsOptions | null {
  return editor?.storage.suggestions?.options ?? null;
}

export function suggestionMode(editor: Editor): SuggestionMode {
  return suggestionPluginKey.getState(editor.state)?.mode ?? "editing";
}

export const Suggestions = Extension.create<SuggestionsOptions, SuggestionsStorage>({
  name: "suggestions",
  // Run before other append transactions (such as the trailing paragraph)
  // so a tracked deletion is restored before they treat it as gone.
  priority: 1000,

  addOptions() {
    return { getCurrentUser: () => null, mode: "editing" };
  },

  addStorage() {
    return { options: null, cards: suggestionCards };
  },

  addGlobalAttributes() {
    return [
      {
        types: "nodes",
        attributes: {
          suggestion: {
            default: null as string | null,
            keepOnSplit: false,
            rendered: false,
          },
        },
      },
    ];
  },

  onBeforeCreate() {
    if (!this.options.getCurrentUser) warnMissingUser();
    this.storage.options = this.options;
    const read = this.editor.getJSON.bind(this.editor);
    this.editor.getJSON = () => stripNullSuggestion(read()) as ReturnType<typeof read>;
  },

  addCommands() {
    const run = (state: Editor["state"], dispatch: ((tr: ReturnType<Editor["state"]["tr"]["setMeta"]>) => void) | undefined, editor: Editor, ids: string[], action: "accept" | "reject") => {
      if (!editor.isEditable || isEditorLocked(editor) || !ids.length) return false;
      const tr = applySuggestions(state, ids, action);
      if (!tr) return false;
      if (dispatch) dispatch(tr);
      return true;
    };
    return {
      setSuggestionMode: (mode) => ({ tr, dispatch }) => {
        if (dispatch) dispatch(tr.setMeta(SUGGESTION_MODE_META, mode));
        return true;
      },
      acceptSuggestion: (id) => ({ state, dispatch, editor }) => run(state, dispatch, editor, [id], "accept"),
      rejectSuggestion: (id) => ({ state, dispatch, editor }) => run(state, dispatch, editor, [id], "reject"),
      acceptAllSuggestions: () => ({ state, dispatch, editor }) => run(state, dispatch, editor, suggestionItems(state.doc).map((item) => item.id), "accept"),
      rejectAllSuggestions: () => ({ state, dispatch, editor }) => run(state, dispatch, editor, suggestionItems(state.doc).map((item) => item.id), "reject"),
    };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    const options = this.options;
    return [
      new Plugin<SuggestionPluginState>({
        key: suggestionPluginKey,
        // Replace All and similar commands make one step per change while suggesting, so each is tracked.
        [TRACKS_EDITS]: (state: EditorState) => suggestionPluginKey.getState(state)?.mode === "suggesting",
        state: {
          init: () => ({ mode: options.mode ?? "editing" }),
          apply(tr, value) {
            const mode = tr.getMeta(SUGGESTION_MODE_META) as SuggestionMode | undefined;
            return mode ? { mode } : value;
          },
        },
        filterTransaction(tr, state) {
          if (suggestionPluginKey.getState(state)?.mode !== "viewing") return true;
          if (!tr.docChanged || tr.getMeta(SUGGESTION_META) || tr.getMeta("blockcnUpload")) return true;
          const remote = tr.getMeta("y-sync$") as { isChangeOrigin?: boolean } | undefined;
          return Boolean(remote?.isChangeOrigin);
        },
        appendTransaction(transactions, oldState, newState) {
          if (suggestionPluginKey.getState(newState)?.mode !== "suggesting") return null;
          if (!editor.isEditable || isEditorLocked(newState)) return null;
          const user = options.getCurrentUser(editor);
          if (!user) return null;
          const tracked = trackSuggestions(transactions, newState, user, oldState.selection);
          // The one place a copied tag is stripped; only after this user's own edit, never a collaborator's.
          const copiedPos = transactions.some(isTrackedEdit) ? copiedSuggestionSplitPos(oldState.selection, newState) : null;
          if (tracked && copiedPos !== null && tracked.doc.nodeAt(copiedPos)?.attrs.suggestion) {
            tracked.setNodeAttribute(copiedPos, "suggestion", null);
          }
          if (tracked) return tracked;
          if (copiedPos === null) return null;
          return newState.tr.setMeta(SUGGESTION_META, true).setNodeAttribute(copiedPos, "suggestion", null);
        },
        props: {
          decorations(state) {
            return blockSuggestionDecorations(state.doc);
          },
        },
      }),
    ];
  },
});

export function createSuggestionExtensions(options: SuggestionsOptions) {
  if (!options.getCurrentUser) warnMissingUser();
  return [SuggestionInsert, SuggestionDelete, Suggestions.configure(options)];
}
