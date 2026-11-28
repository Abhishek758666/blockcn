import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";

interface Placed {
  id: string;
  pos: number;
  node: PMNode;
}

/** 1-based number of the first reference with this id, in document order. */
export function footnoteNumber(doc: PMNode, id: string): number {
  const ids: string[] = [];
  doc.descendants((node) => {
    if (node.type.name !== "footnoteReference") return;
    const refId = String(node.attrs.id ?? "");
    if (!ids.includes(refId)) ids.push(refId);
  });
  const index = ids.indexOf(id);
  return index < 0 ? 0 : index + 1;
}

function collect(doc: PMNode): { refs: Placed[]; notes: Placed[] } {
  const refs: Placed[] = [];
  const notes: Placed[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "footnoteReference") refs.push({ id: String(node.attrs.id ?? ""), pos, node });
    if (node.type.name === "footnote") notes.push({ id: String(node.attrs.id ?? ""), pos, node });
  });
  return { refs, notes };
}

function unique(ids: string[]): string[] {
  const out: string[] = [];
  for (const id of ids) if (!out.includes(id)) out.push(id);
  return out;
}

/** End of the notes, before the empty paragraph StarterKit keeps at the bottom. */
function notesEnd(doc: PMNode): number {
  const last = doc.lastChild;
  if (last?.type.name === "paragraph" && last.content.size === 0 && doc.childCount > 1) {
    return doc.content.size - last.nodeSize;
  }
  return doc.content.size;
}

function isSettled(doc: PMNode, notes: Placed[], wanted: string[]): boolean {
  if (notes.length !== wanted.length || notes.some((note, index) => note.id !== wanted[index])) return false;
  let pos = notesEnd(doc);
  for (let i = notes.length - 1; i >= 0; i -= 1) {
    const note = notes[i];
    if (!note) return false;
    pos -= note.node.nodeSize;
    if (note.pos !== pos) return false;
  }
  return true;
}

/**
 * Drops a note whose reference is gone, and a reference whose note is gone.
 * Notes stay at the end, in reference order. The steps share the user's
 * transaction, so one undo restores both sides.
 */
export function reconcileFootnotes(state: EditorState): Transaction | null {
  const { refs, notes } = collect(state.doc);
  if (refs.length === 0 && notes.length === 0) return null;
  const noteById = new Map(notes.map((note) => [note.id, note]));
  const inside = (ref: Placed, note: Placed) => ref.pos > note.pos && ref.pos < note.pos + note.node.nodeSize;
  // A note is kept when a reference in the body reaches it, directly or through
  // references in other kept notes. One pass, so deleting a reference whose note
  // holds another reference drops both notes.
  const reachable = new Set<string>();
  const queue = refs.filter((ref) => !notes.some((note) => inside(ref, note))).map((ref) => ref.id);
  while (queue.length) {
    const id = queue.shift()!;
    const note = noteById.get(id);
    if (!note || reachable.has(id)) continue;
    reachable.add(id);
    for (const ref of refs) if (inside(ref, note)) queue.push(ref.id);
  }
  const orphanNotes = notes.filter((note) => !reachable.has(note.id));
  // A reference inside a dropped note goes with it.
  const dropped = (ref: Placed) => orphanNotes.some((note) => inside(ref, note));
  const wanted = unique(refs.filter((ref) => reachable.has(ref.id) && !dropped(ref)).map((ref) => ref.id));
  const orphanRefs = refs.filter((ref) => !noteById.has(ref.id) && !dropped(ref));
  const kept = notes.filter((note) => wanted.includes(note.id));
  if (orphanRefs.length === 0 && orphanNotes.length === 0 && isSettled(state.doc, kept, wanted)) return null;

  const tr = state.tr;
  const moving = isSettled(state.doc, kept, wanted) ? [] : kept;
  const ranges = [...orphanNotes, ...orphanRefs, ...moving].sort((a, b) => b.pos - a.pos);
  for (const range of ranges) tr.delete(range.pos, range.pos + range.node.nodeSize);
  if (moving.length > 0) {
    const copies = wanted.flatMap((id) => {
      const node = noteById.get(id)?.node;
      return node ? [node.type.create(node.attrs, node.content, node.marks)] : [];
    });
    if (copies.length) tr.insert(tr.mapping.map(notesEnd(state.doc)), copies);
  }
  tr.setMeta("footnotes", true);
  return tr;
}
