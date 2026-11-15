import { Extension } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import type { CollaborationSession } from "./useCollaboration";
import "./collaboration.css";

export interface CollaborationUser {
  name: string;
  /** Hex color — the remote selection highlight appends an alpha suffix to it. */
  color: string;
}

export interface CollaborationExtensionOptions {
  /**
   * Leave StarterKit's undo/redo registered. Collaboration then warns, because
   * the two histories conflict. Omit this (or pass `false`) to drop it.
   */
  history?: boolean;
}

/**
 * Spread alongside `createEditorExtensions()`. Local undo/redo is removed
 * unless `history: true` is passed, in which case Tiptap warns.
 */
export function createCollaborationExtensions(
  session: CollaborationSession,
  user: CollaborationUser,
  options: CollaborationExtensionOptions = {},
) {
  return [
    ...(options.history
      ? []
      : [
          Extension.create({
            name: "blockcnCollaborationHistory",
            onBeforeCreate() {
              const extensions = this.editor.extensionManager.extensions;
              const index = extensions.findIndex((extension) => extension.name === "undoRedo");
              if (index >= 0) extensions.splice(index, 1);
            },
          }),
        ]),
    // The provider also gives the columns addon awareness (who repairs shared layouts).
    Collaboration.configure({ document: session.doc, provider: session.provider }),
    CollaborationCaret.configure({
      provider: session.provider,
      user,
      render: (person) => {
        const cursor = document.createElement("span");
        cursor.classList.add("collaboration-carets__caret");
        cursor.setAttribute("style", `border-color: ${person.color}`);
        const label = document.createElement("div");
        label.classList.add("collaboration-carets__label");
        label.setAttribute("style", `background-color: ${person.color}`);
        if ("clientId" in person && person.clientId != null) label.setAttribute("data-client-id", String(person.clientId));
        label.textContent = String(person.name ?? "");
        cursor.append(label);
        return cursor;
      },
    }),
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
