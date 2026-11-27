import { Extension, type Extensions } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type Transaction } from "@tiptap/pm/state";
import { Superscript } from "lucide-react";
import { shortcutKeys, type ShortcutBinding } from "../../../editor-core/commands/shortcuts";
import { SLASH_CATEGORY_ADVANCED, SLASH_CATEGORY_ORDER, type SlashCategory } from "../../../editor-core/slash/items";
import { bindExportRegistry } from "../../../lib/export/registry";
import { Footnote, FootnoteReference } from "./nodes";
import { reconcileFootnotes } from "./numbering";
import { footnoteSerializers, stampFootnoteNumbers } from "./serialize";

const FOOTNOTE_NODES = new Set(["footnote", "footnoteReference"]);

/**
 * Whether a step inserts or removes a footnote or a reference. A step that is
 * not a plain replace (an unknown kind) counts, so it is always checked.
 */
function touchesFootnotes(tr: Transaction): boolean {
  return tr.steps.some((step, index) => {
    const { from, to, slice } = step as { from?: number; to?: number; slice?: { content: { descendants(f: (node: PMNode) => boolean | void): void } } };
    if (typeof from !== "number" || typeof to !== "number") return !("pos" in step);
    let found = false;
    const check = (node: PMNode) => {
      if (FOOTNOTE_NODES.has(node.type.name)) found = true;
      return !found;
    };
    slice?.content.descendants(check);
    if (!found && to > from) tr.docs[index]?.nodesBetween(from, to, check);
    return found;
  });
}

export interface FootnoteOptions {
  /**
   * Default `Mod-Alt-n`. `Mod-Alt-f` is find-and-replace, so this does not use it.
   * `false` turns the shortcut off.
   */
  shortcut?: ShortcutBinding;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    footnotes: {
      insertFootnote: () => ReturnType;
    };
  }
}

const footnoteKey = new PluginKey("footnotes");

export const Footnotes = Extension.create<FootnoteOptions>({
  name: "footnotes",

  addOptions() {
    return { shortcut: "Mod-Alt-n" as ShortcutBinding };
  },

  addCommands() {
    return {
      insertFootnote:
        () =>
        ({ state, tr, dispatch, editor }) => {
          if (!editor.isEditable) return false;
          const id = crypto.randomUUID();
          const ref = state.schema.nodes.footnoteReference?.create({ id });
          const paragraph = state.schema.nodes.paragraph?.create();
          const note = paragraph && state.schema.nodes.footnote?.create({ id }, paragraph);
          if (!ref || !note) return false;
          if (!dispatch) return true;
          tr.replaceSelectionWith(ref, false);
          tr.insert(tr.mapping.map(state.doc.content.size), note);
          const textPos = tr.doc.content.size - note.nodeSize + 2;
          const pos = Math.max(1, Math.min(textPos, tr.doc.content.size - 1));
          tr.setSelection(TextSelection.near(tr.doc.resolve(pos)));
          tr.scrollIntoView();
          dispatch(tr);
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    const keys = shortcutKeys(this.options.shortcut);
    return Object.fromEntries(keys.map((key) => [key, () => this.editor.commands.insertFootnote()]));
  },

  addProseMirrorPlugins() {
    // The first change checks the whole document (a loaded one may hold an orphaned note).
    // After that, typing never adds or removes a footnote, so only those changes walk it.
    let checked = false;
    return [
      new Plugin({
        key: footnoteKey,
        appendTransaction(transactions, _old, state) {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          if (checked && !transactions.some((tr) => tr.docChanged && touchesFootnotes(tr))) return null;
          checked = true;
          if (transactions.some((tr) => tr.getMeta("footnotes"))) return null;
          return reconcileFootnotes(state);
        },
      }),
    ];
  },
});

export const FOOTNOTE_SLASH_CATEGORY: SlashCategory = {
  id: SLASH_CATEGORY_ADVANCED,
  title: "Advanced",
  order: SLASH_CATEGORY_ORDER[SLASH_CATEGORY_ADVANCED],
  items: [
    {
      id: "footnote",
      type: "footnote",
      label: "Footnote",
      description: "A note at the end of the page",
      keywords: ["footnote", "note", "advanced"],
      icon: Superscript,
      category: SLASH_CATEGORY_ADVANCED,
      command: (editor, range) => {
        editor.chain().focus().deleteRange(range).insertFootnote().run();
      },
    },
  ],
};

export function createFootnoteExtensions(options: FootnoteOptions = {}): Extensions {
  return [
    FootnoteReference,
    Footnote,
    Footnotes.configure(options),
    bindExportRegistry("footnotes", { serializers: footnoteSerializers, prepareDoc: (doc) => stampFootnoteNumbers(doc) }),
  ];
}
