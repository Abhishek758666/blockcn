import type { Editor } from "@tiptap/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { editorLockPluginKey, isEditorLocked } from "@/editor-core/lock/EditorLock";
import { createEditor, doc, p, text } from "@/test/editor";

let editor: Editor;

beforeEach(() => {
  editor = createEditor(doc(p(text("hello"))));
});

afterEach(() => {
  editor.destroy();
});

const owners = () => editorLockPluginKey.getState(editor.state);
const docText = () => editor.state.doc.textContent;

/** Dispatches a raw local insertion, bypassing Tiptap commands. */
function insertLocally(value: string) {
  editor.view.dispatch(editor.state.tr.insertText(value, 1));
}

function insertAsRemote(value: string) {
  editor.view.dispatch(
    editor.state.tr.insertText(value, 1).setMeta("y-sync$", { isChangeOrigin: true }),
  );
}

describe("EditorLock", () => {
  it("starts unlocked", () => {
    expect(owners()).toEqual([]);
    expect(isEditorLocked(editor)).toBe(false);
    expect(isEditorLocked(editor.state)).toBe(false);
  });

  it("lockEditor records the owner and blocks local doc changes", () => {
    expect(editor.commands.lockEditor("ai")).toBe(true);
    expect(owners()).toEqual(["ai"]);
    expect(isEditorLocked(editor)).toBe(true);

    insertLocally("X");
    editor.commands.insertContent("Y");
    editor.commands.setContent(doc(p(text("replaced"))));
    expect(docText()).toBe("hello");
  });

  it("still allows selection-only transactions while locked", () => {
    editor.commands.lockEditor("ai");
    editor.commands.setTextSelection(3);
    expect(editor.state.selection.from).toBe(3);
  });

  it('lets "y-sync$" transactions through while locked', () => {
    editor.commands.lockEditor("ai");
    insertAsRemote("R");
    expect(docText()).toBe("Rhello");
    expect(isEditorLocked(editor)).toBe(true);
  });

  it("stays locked until every owner has unlocked", () => {
    editor.commands.lockEditor("ai");
    editor.commands.lockEditor("review");
    expect(owners()).toEqual(["ai", "review"]);

    editor.commands.unlockEditor("ai");
    expect(owners()).toEqual(["review"]);
    expect(isEditorLocked(editor)).toBe(true);
    insertLocally("X");
    expect(docText()).toBe("hello");

    editor.commands.unlockEditor("review");
    expect(owners()).toEqual([]);
    expect(isEditorLocked(editor)).toBe(false);
    insertLocally("X");
    expect(docText()).toBe("Xhello");
  });

  it("treats owners as a set: locking twice needs only one unlock", () => {
    editor.commands.lockEditor("ai");
    editor.commands.lockEditor("ai");
    expect(owners()).toEqual(["ai"]);
    editor.commands.unlockEditor("ai");
    expect(isEditorLocked(editor)).toBe(false);
  });

  it("ignores unlocks from owners that never locked", () => {
    editor.commands.lockEditor("ai");
    editor.commands.unlockEditor("someone-else");
    expect(owners()).toEqual(["ai"]);
  });

  it("drops an unlock chained with a doc change, since the whole transaction is rejected", () => {
    // Callers unlock in a transaction of their own (see AskAIPanel's accept).
    editor.commands.lockEditor("ai");
    editor.chain().insertContentAt(1, "X").unlockEditor("ai").run();
    expect(docText()).toBe("hello");
    expect(owners()).toEqual(["ai"]);
  });

  it("can() checks the lock commands without changing state", () => {
    expect(editor.can().lockEditor("ai")).toBe(true);
    expect(owners()).toEqual([]);
    editor.commands.lockEditor("ai");
    expect(editor.can().unlockEditor("ai")).toBe(true);
    expect(owners()).toEqual(["ai"]);
  });

  it("rejects transactions other plugins append to a remote change", () => {
    // TrailingNode would add a paragraph after the new last-block heading, but
    // its appended transaction carries no "y-sync$" meta.
    editor.commands.lockEditor("ai");
    editor.view.dispatch(
      editor.state.tr
        .setBlockType(0, editor.state.doc.content.size, editor.schema.nodes.heading!, { level: 1 })
        .setMeta("y-sync$", { isChangeOrigin: true }),
    );
    expect(editor.state.doc.childCount).toBe(1);
    expect(editor.state.doc.child(0).type.name).toBe("heading");
  });

  it("marks the editor DOM while locked", () => {
    editor.commands.lockEditor("ai");
    expect(editor.view.dom.getAttribute("data-locked")).toBe("true");
    editor.commands.unlockEditor("ai");
    expect(editor.view.dom.hasAttribute("data-locked")).toBe(false);
  });

  it("blocks editing keys but not navigation, copy, or select-all", () => {
    // Call the lock plugin's handler directly; the other keymaps need real layout.
    const plugin = editorLockPluginKey.get(editor.state)!;
    const handled = (init: KeyboardEventInit) =>
      plugin.props.handleKeyDown!.call(plugin, editor.view, new KeyboardEvent("keydown", init));

    expect(handled({ key: "x" })).toBe(false);

    editor.commands.lockEditor("ai");
    expect(handled({ key: "x" })).toBe(true);
    expect(handled({ key: "Backspace" })).toBe(true);
    expect(handled({ key: "z", ctrlKey: true })).toBe(true);
    expect(handled({ key: "ArrowDown" })).toBe(false);
    expect(handled({ key: "c", metaKey: true })).toBe(false);
    expect(handled({ key: "a", ctrlKey: true })).toBe(false);
  });
});
