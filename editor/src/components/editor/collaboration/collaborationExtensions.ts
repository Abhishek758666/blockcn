import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import type { CollaborationSession } from "./useCollaboration";
import "./collaboration.css";

export interface CollaborationUser {
  name: string;
  /** Hex color — the remote selection highlight appends an alpha suffix to it. */
  color: string;
}

/**
 * Spread alongside `createEditorExtensions({ history: false })` — the
 * Collaboration extension replaces StarterKit's undo/redo with a Yjs-aware
 * one and logs a warning if both are registered.
 */
export function createCollaborationExtensions(
  session: CollaborationSession,
  user: CollaborationUser,
) {
  return [
    // The provider also gives the columns addon awareness (who repairs shared layouts).
    Collaboration.configure({ document: session.doc, provider: session.provider }),
    CollaborationCaret.configure({ provider: session.provider, user }),
  ];
}

const USER_COLORS = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
];

const USER_NAMES = [
  "Ada",
  "Grace",
  "Linus",
  "Margaret",
  "Alan",
  "Barbara",
  "Ken",
  "Radia",
];

/** Placeholder identity for demos — replace with your signed-in user. */
export function createRandomCollaborationUser(): CollaborationUser {
  const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
  return { name: pick(USER_NAMES), color: pick(USER_COLORS) };
}
