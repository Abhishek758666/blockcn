import { Extension } from "@tiptap/core";
import type { Mark } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { safeUrl } from "../../lib/mediaUrl";
import { isEditorLocked } from "../lock/EditorLock";

export const linkOpenPluginKey = new PluginKey("blockcnLinkOpen");

/** The link mark behind an anchor the editor rendered, or null for any other anchor. */
export function linkMarkAt(view: EditorView, anchor: HTMLAnchorElement): Mark | null {
  const linkType = view.state.schema.marks.link;
  if (!linkType || !view.dom.contains(anchor)) return null;
  let pos: number;
  try {
    pos = view.posAtDOM(anchor, 0);
  } catch {
    return null;
  }
  const $pos = view.state.doc.resolve(pos);
  return linkType.isInSet($pos.nodeAfter?.marks ?? []) ?? linkType.isInSet($pos.marks()) ?? null;
}

/**
 * Opens links from the document. A plain click while editing places the
 * caret, so there it takes Ctrl+click (⌘+click on a Mac). While the editor is
 * locked a plain click opens the link. With `setEditable(false)` the browser
 * follows the anchor itself. Only hrefs `safeUrl` accepts are opened, always
 * in a new tab without an opener.
 */
export const LinkOpen = Extension.create({
  name: "linkOpen",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: linkOpenPluginKey,
        props: {
          handleClick(view, _pos, event) {
            if (event.button !== 0 || !view.editable) return false;
            const anchor = event.target instanceof Element ? event.target.closest("a") : null;
            if (!anchor) return false;
            const modified = event.metaKey || event.ctrlKey;
            if (!modified && !isEditorLocked(view.state)) return false;
            const mark = linkMarkAt(view, anchor);
            const href = safeUrl(mark?.attrs.href);
            if (!href) return false;
            event.preventDefault();
            window.open(href, "_blank", "noopener,noreferrer");
            return true;
          },
        },
      }),
    ];
  },
});
