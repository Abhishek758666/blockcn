import { combineTransactionSteps, Extension, getChangedRanges, type Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { allowWhileLocked } from "../lock/EditorLock";
import { safeUrl } from "../../lib/mediaUrl";

export const urlSafetyPluginKey = new PluginKey("blockcnUrlSafety");

export type UrlSafetyOptions = {
  /**
   * Whether `blob:` srcs are kept. Object URLs only resolve in the tab that
   * created them, so they are fine for a local document and wrong for a shared
   * one. By default they are kept unless the Collaboration extension is
   * registered, so a `blob:` src never reaches a Yjs-synced document.
   */
  allowBlob?: boolean | ((state: EditorState) => boolean);
};

/** `safeUrl`, plus `blob:` when allowed. */
export function isAllowedSrc(src: string, allowBlob: boolean): boolean {
  if (src.trim().toLowerCase().startsWith("blob:")) return allowBlob;
  return safeUrl(src) !== null;
}

/**
 * Removes unsafe link-mark hrefs and media/link-block `src`s in `from..to`.
 * Returns whether anything changed.
 */
function sanitizeRange(tr: Transaction, from: number, to: number, allowBlob: boolean): boolean {
  let changed = false;
  const linkType = tr.doc.type.schema.marks.link;
  tr.doc.nodesBetween(from, to, (node: PMNode, pos: number) => {
    if (linkType && node.isText) {
      for (const mark of node.marks) {
        if (mark.type !== linkType) continue;
        const href = mark.attrs.href;
        if (typeof href === "string" && href && safeUrl(href)) continue;
        tr.removeMark(pos, pos + node.nodeSize, mark);
        changed = true;
      }
    }
    const src = node.attrs?.src;
    if (typeof src === "string" && src && !isAllowedSrc(src, allowBlob)) {
      tr.setNodeAttribute(pos, "src", null);
      changed = true;
    }
    return true;
  });
  return changed;
}

/**
 * Applies the link and media URL rules to content from any source:
 * `setContent`, JSON import, collaboration updates, and the initial `content`.
 * Tiptap's Link `isAllowedUri` only covers parsed HTML and typed/pasted links,
 * so without this a `javascript:` href in JSON would stay clickable.
 */
export const UrlSafety = Extension.create<UrlSafetyOptions>({
  name: "urlSafety",

  addOptions() {
    return { allowBlob: undefined };
  },

  onCreate() {
    const { state, view } = this.editor;
    const tr = state.tr;
    const collaborative = isCollaborative(this.editor);
    if (sanitizeRange(tr, 0, state.doc.content.size, resolveAllowBlob(this.options, state, collaborative))) {
      view.dispatch(allowWhileLocked(tr).setMeta("addToHistory", false).setMeta(urlSafetyPluginKey, true));
    }
  },

  addProseMirrorPlugins() {
    const options = this.options;
    const collaborative = isCollaborative(this.editor);
    return [
      new Plugin({
        key: urlSafetyPluginKey,
        appendTransaction(transactions, oldState, newState) {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          if (transactions.every((tr) => tr.getMeta(urlSafetyPluginKey))) return null;
          const allowBlob = resolveAllowBlob(options, newState, collaborative);
          const tr = newState.tr;
          let changed = false;
          // y-tiptap replaces the whole document, so the step map covers everything.
          // Diff the old and new content and sanitize only that span.
          if (transactions.some((transaction) => transaction.getMeta("y-sync$"))) {
            const start = oldState.doc.content.findDiffStart(newState.doc.content);
            const end = start == null ? null : oldState.doc.content.findDiffEnd(newState.doc.content);
            if (start != null && end) {
              const from = Math.max(0, start);
              const to = Math.min(newState.doc.content.size, end.b);
              if (sanitizeRange(tr, from, to, allowBlob)) changed = true;
            }
          } else {
            const transform = combineTransactionSteps(oldState.doc, [...transactions]);
            for (const { newRange } of getChangedRanges(transform)) {
              const from = Math.max(0, newRange.from - 1);
              const to = Math.min(newState.doc.content.size, newRange.to + 1);
              if (sanitizeRange(tr, from, to, allowBlob)) changed = true;
            }
          }
          if (!changed) return null;
          return allowWhileLocked(tr).setMeta("addToHistory", false).setMeta(urlSafetyPluginKey, true);
        },
      }),
    ];
  },
});

function isCollaborative(editor: Editor): boolean {
  return editor.extensionManager.extensions.some((extension) => extension.name === "collaboration");
}

function resolveAllowBlob(options: UrlSafetyOptions, state: EditorState, collaborative: boolean): boolean {
  if (options.allowBlob === undefined) return !collaborative;
  return typeof options.allowBlob === "function" ? options.allowBlob(state) : options.allowBlob;
}
