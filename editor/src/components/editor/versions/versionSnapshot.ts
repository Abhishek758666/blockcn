import type { Editor, JSONContent } from "@tiptap/core";
import type { VersionRecord } from "./versionTypes";

/** The collaboration document, when that extension is installed. */
export interface CollaborationDoc {
  gc: boolean;
  getXmlFragment(name: string): unknown;
}

interface CollaborationExtension {
  name: string;
  options: {
    document?: CollaborationDoc | null;
    field?: string;
    provider?: { awareness?: AwarenessLike | null } | null;
  };
}

export interface AwarenessLike {
  clientID: number;
  getStates(): Map<number, { blockcnVersions?: { eligible?: boolean } }>;
  setLocalStateField?(field: string, value: unknown): void;
}

export function collaborationExtension(editor: Editor): CollaborationExtension | null {
  const found = editor.extensionManager.extensions.find((item) => item.name === "collaboration");
  return (found as CollaborationExtension | undefined) ?? null;
}

export function collaborationDoc(editor: Editor): CollaborationDoc | null {
  return collaborationExtension(editor)?.options.document ?? null;
}

export function collaborationAwareness(editor: Editor): AwarenessLike | null {
  const names = ["collaborationCaret", "collaboration"];
  for (const name of names) {
    const found = editor.extensionManager.extensions.find((item) => item.name === name) as
      | CollaborationExtension
      | undefined;
    const awareness = found?.options.provider?.awareness;
    if (awareness) return awareness;
  }
  return null;
}

function collaborationField(editor: Editor): string {
  return collaborationExtension(editor)?.options.field || "default";
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** JSON when the editor is local. A Yjs snapshot when collaboration is installed. */
export async function captureVersionData(editor: Editor): Promise<Pick<VersionRecord, "kind" | "data">> {
  const doc = collaborationDoc(editor);
  if (!doc) return { kind: "json", data: JSON.stringify(editor.getJSON()) };
  const Y = await import("yjs");
  return { kind: "yjs", data: encodeBase64(Y.encodeSnapshot(Y.snapshot(doc as never))) };
}

/** The document a snapshot describes. Yjs snapshots are read from the live collaborative doc. */
export async function versionToJSON(editor: Editor, record: Pick<VersionRecord, "kind" | "data">): Promise<JSONContent> {
  if (record.kind === "json") return JSON.parse(record.data) as JSONContent;
  const doc = collaborationDoc(editor);
  if (!doc) throw new Error("This version is a Yjs snapshot. Open it in a collaborative editor to restore it.");
  const Y = await import("yjs");
  const { yXmlFragmentToProseMirrorRootNode } = await import("@tiptap/y-tiptap");
  const restored = Y.createDocFromSnapshot(doc as never, Y.decodeSnapshot(decodeBase64(record.data)));
  const fragment = restored.getXmlFragment(collaborationField(editor));
  return yXmlFragmentToProseMirrorRootNode(fragment, editor.schema).toJSON() as JSONContent;
}
