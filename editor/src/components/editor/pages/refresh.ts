import type { Editor } from "@tiptap/core";
import type { PageItem } from "./types";

const PAGE_NODES = new Set(["pageMention", "pageLink"]);

/** Updates cached titles from `fetchPages`. A failed fetch leaves the cache. */
export async function refreshPageAttrs(editor: Editor): Promise<void> {
  const fetchPages = editor.storage.pages?.fetchPages;
  if (!fetchPages || editor.isDestroyed) return;
  const titles = new Set<string>();
  editor.state.doc.descendants((node) => {
    if (PAGE_NODES.has(node.type.name)) titles.add(String(node.attrs.title ?? ""));
  });
  if (titles.size === 0) return;
  const found = new Map<string, PageItem>();
  try {
    for (const title of titles) {
      for (const page of await fetchPages(title)) found.set(page.id, page);
    }
  } catch {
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
