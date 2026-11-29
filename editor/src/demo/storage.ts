import type { JSONContent } from "@tiptap/core";

const PREFIX = "blockcn-demo:";

function key(id: string) {
  return PREFIX + id;
}

/** The local demo, or the snapshot saved when a room was created. */
export function loadDemo(id: string): JSONContent | null {
  try {
    const raw = localStorage.getItem(key(id));
    if (!raw) return null;
    const json = JSON.parse(raw) as JSONContent;
    return json?.type === "doc" ? json : null;
  } catch {
    return null;
  }
}

export function saveDemo(id: string, json: JSONContent) {
  try {
    localStorage.setItem(key(id), JSON.stringify(json));
  } catch {
    // A full or blocked store should not stop the editor.
  }
}
