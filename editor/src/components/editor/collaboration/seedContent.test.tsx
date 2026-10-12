import { renderHook } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import {
  useSeedCollaborativeContent,
  type CollaborationSession,
} from "@/components/editor/collaboration/useCollaboration";
import { createEditorExtensions } from "@/editor-core/schema/extensions";

const content = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Seed" }] }] };
const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function collabEditor(doc: Y.Doc, editable = true) {
  const editor = new Editor({
    editable,
    extensions: [...createEditorExtensions({ history: false }), Collaboration.configure({ document: doc })],
  });
  editors.push(editor);
  return editor;
}
const session = (doc: Y.Doc) => ({ doc, provider: {} }) as unknown as CollaborationSession;

describe("useSeedCollaborativeContent (client seeding, opt-in)", () => {
  it("seeds an empty room once, setting the flag in the same Yjs transaction", () => {
    const doc = new Y.Doc();
    const updates: Uint8Array[] = [];
    doc.on("update", (update: Uint8Array) => updates.push(update));
    const editor = collabEditor(doc);
    updates.length = 0;
    renderHook(() => useSeedCollaborativeContent(editor, { session: session(doc), synced: true, readOnly: false }, content));
    expect(editor.getText()).toBe("Seed");
    expect(doc.getMap("blockcn").get("seeded")).toBe(true);
    expect(updates).toHaveLength(1);
  });

  it("does not seed again once the flag is set, even if the document was emptied", () => {
    const doc = new Y.Doc();
    doc.getMap("blockcn").set("seeded", true);
    const editor = collabEditor(doc);
    renderHook(() => useSeedCollaborativeContent(editor, { session: session(doc), synced: true, readOnly: false }, content));
    expect(editor.getText()).toBe("");
  });

  it("never seeds from a read-only client", () => {
    const doc = new Y.Doc();
    const readOnly = collabEditor(doc);
    renderHook(() => useSeedCollaborativeContent(readOnly, { session: session(doc), synced: true, readOnly: true }, content));
    expect(doc.getXmlFragment("default").length).toBe(0);
    const notEditable = collabEditor(new Y.Doc(), false);
    renderHook(() =>
      useSeedCollaborativeContent(notEditable, { session: session(new Y.Doc()), synced: true, readOnly: false }, content),
    );
    expect(notEditable.getText()).toBe("");
  });
});
