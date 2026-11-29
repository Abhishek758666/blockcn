import type { Editor } from "@tiptap/core";
import type { PageItem } from "./types";

const PAGE_NODES = new Set(["pageMention", "pageLink"]);

/** Updates cached titles from `fetchPages`. A failed fetch leaves the cache. */
export async function refreshPageAttrs(editor: Editor): Promise<void> {
  const fetchPages = editor.storage.pages?.fetchPages;
  const fetchPagesById = editor.storage.pages?.fetchPagesById;
  if ((!fetchPages && !fetchPagesById) || editor.isDestroyed) return;
  const ids = new Set<string>();
  const titles = new Set<string>();
  editor.state.doc.descendants((node) => {
    if (!PAGE_NODES.has(node.type.name)) return;
    const id = String(node.attrs.id ?? "");
    if (id) ids.add(id);
    titles.add(String(node.attrs.title ?? ""));
  });
  if (ids.size === 0) return;
  const found = new Map<string, PageItem>();
  let byIdFailed = false;
  if (fetchPagesById) {
    try {
      for (const page of await fetchPagesById([...ids])) found.set(page.id, page);
    } catch {
      // Fall back to the title search below, as when `fetchPagesById` is not set.
      byIdFailed = true;
    }
  }
  if (fetchPages) {
    try {
      for (const title of titles) {
        if ([...ids].every((id) => found.has(id))) break;
        for (const page of await fetchPages(title)) found.set(page.id, page);
      }
    } catch {
      return;
    }
  } else if (byIdFailed) {
    return;
  }
  if (editor.isDestroyed) return;
  const tr = editor.state.tr;
  let changed = false;
  editor.state.doc.descendants((node, pos) => {
    if (!PAGE_NODES.has(node.type.name)) return;
    const hit = found.get(String(node.attrs.id ?? ""));
    const missing = !hit;
    const title = hit?.title ?? String(node.attrs.title ?? "");
    const icon = hit?.icon ?? String(node.attrs.icon ?? "");
    if (Boolean(node.attrs.missing) === missing && node.attrs.title === title && String(node.attrs.icon ?? "") === icon) {
      return;
    }
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, title, icon, missing });
    changed = true;
  });
  if (!changed) return;
  tr.setMeta("addToHistory", false);
  tr.setMeta("pagesRefresh", true);
  editor.view.dispatch(tr);
}
