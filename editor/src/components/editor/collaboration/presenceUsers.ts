import * as Y from "yjs";

export interface AwarenessCursor {
  head?: object;
}

export interface AwarenessState {
  user?: { name?: string; color?: string };
  cursor?: AwarenessCursor | null;
}

export interface PresentUser {
  clientId: number;
  name: string;
  color: string;
  isSelf: boolean;
  cursor: AwarenessCursor | null;
}

/** People currently in the room, with the local client first. */
export function readPresentUsers(
  states: ReadonlyMap<number, AwarenessState>,
  selfId: number,
): PresentUser[] {
  const users: PresentUser[] = [];
  states.forEach((state, clientId) => {
    const name = state.user?.name;
    if (!name) return;
    users.push({
      clientId,
      name,
      color: state.user?.color || "#64748b",
      isSelf: clientId === selfId,
      cursor: state.cursor ?? null,
    });
  });
  return users.sort((a, b) => Number(b.isSelf) - Number(a.isSelf) || a.clientId - b.clientId);
}

/** True once a user has not moved their caret for `idleAfterMs`. */
export function isPresenceIdle(lastSeen: number, now: number, idleAfterMs: number): boolean {
  return now - lastSeen >= idleAfterMs;
}

export function shouldStopFollow(key: string): boolean {
  if (key === "Escape" || key === "Backspace" || key === "Delete" || key === "Enter" || key === "Tab") return true;
  return key.length === 1;
}

/** Follow `clientId`, or stop when that id is chosen again. */
export function nextFollow(current: number | null, clientId: number): number | null {
  return current === clientId ? null : clientId;
}

function parentOf(type: Y.AbstractType<unknown>): Y.AbstractType<unknown> | null {
  const item = (type as { _item?: { parent?: Y.AbstractType<unknown> } | null })._item;
  return item?.parent ?? null;
}

/** The top-level block node name at a remote caret, or null when it cannot be resolved. */
export function blockNameAtCursor(doc: Y.Doc, cursor: AwarenessCursor | null): string | null {
  if (!cursor?.head) return null;
  let relative: Y.RelativePosition;
  try {
    relative = Y.createRelativePositionFromJSON(cursor.head);
  } catch {
    return null;
  }
  let absolute: Y.AbsolutePosition | null;
  try {
    absolute = Y.createAbsolutePositionFromRelativePosition(relative, doc);
  } catch {
    return null;
  }
  if (!absolute) return null;
  // Compare constructor names. `instanceof` fails when the editor and the
  // test resolve two copies of yjs, and a bad cursor throws instead of returning null.
  let current: Y.AbstractType<unknown> | null = absolute.type;
  let name: string | null = current.constructor.name === "YXmlElement" ? (current as Y.XmlElement).nodeName : null;
  while (current) {
    const parent = parentOf(current);
    if (!parent || parent.constructor.name === "YXmlFragment") break;
    if (parent.constructor.name === "YXmlElement") name = (parent as Y.XmlElement).nodeName;
    current = parent;
  }
  return name;
}

/** Scrolls to the caret for this client. A name match is only the fallback when the caret has no id. */
export function scrollCaretIntoView(root: ParentNode, user: { clientId: number; name: string }): boolean {
  const byId = root.querySelector(`.collaboration-carets__label[data-client-id="${user.clientId}"]`);
  if (byId instanceof HTMLElement) {
    byId.scrollIntoView({ block: "nearest" });
    return true;
  }
  for (const label of root.querySelectorAll(".collaboration-carets__label")) {
    if (label.textContent === user.name && label instanceof HTMLElement) {
      label.scrollIntoView({ block: "nearest" });
      return true;
    }
  }
  return false;
}
