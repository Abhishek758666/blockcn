import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { createCollaborationExtensions } from "@/components/editor/collaboration/collaborationExtensions";
import type { CollaborationSession } from "@/components/editor/collaboration/useCollaboration";
import { createEditorExtensions } from "@/editor-core/schema/extensions";

function session(): CollaborationSession {
  const doc = new Y.Doc();
  const listeners = new Set<() => void>();
  const awareness = {
    clientID: doc.clientID,
    states: new Map<number, Record<string, unknown>>(),
    on(_event: string, fn: () => void) {
      listeners.add(fn);
    },
    off(_event: string, fn: () => void) {
      listeners.delete(fn);
    },
    setLocalStateField(field: string, value: unknown) {
      const current = awareness.states.get(doc.clientID) ?? {};
      awareness.states.set(doc.clientID, { ...current, [field]: value });
    },
    getLocalState: () => awareness.states.get(doc.clientID) ?? null,
  };
  return {
    doc,
    provider: { awareness, on() {}, off() {}, document: doc },
  } as unknown as CollaborationSession;
}

const user = { name: "Ada", color: "#000000" };
const editors: Editor[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function warnedAboutHistory(warn: ReturnType<typeof vi.spyOn>): boolean {
  return warn.mock.calls.some((call: unknown[]) => String(call[0]).includes("undo-redo"));
}

describe("S3: collaboration history", () => {
  it("disables undoRedo and does not warn when history is left at its default", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const editor = new Editor({
      extensions: [...createEditorExtensions(), ...createCollaborationExtensions(session(), user)],
    });
    editors.push(editor);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(editor.extensionManager.extensions.some((extension) => extension.name === "undoRedo")).toBe(false);
    expect(warnedAboutHistory(warn)).toBe(false);
    warn.mockRestore();
  });

  it("warns when history is explicitly left on", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const editor = new Editor({
      extensions: [
        ...createEditorExtensions({ history: true }),
        ...createCollaborationExtensions(session(), user, { history: true }),
      ],
    });
    editors.push(editor);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(warnedAboutHistory(warn)).toBe(true);
    warn.mockRestore();
  });
});
