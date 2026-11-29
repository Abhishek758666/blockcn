import { act, renderHook } from "@testing-library/react";
import { Editor, type JSONContent } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import type { Transaction } from "@tiptap/pm/state";
import * as Y from "yjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAutosave } from "@/components/editor/useAutosave";
import { isLocalDocChange, useEditor } from "@/components/editor/useEditor";
import { highlightWhenLoaded, loadCodeLanguage } from "@/components/editor/blocks/codeLanguages";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { createEditor, doc, p, text } from "@/test/editor";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const type = (editor: Editor, value: string) => editor.commands.insertContentAt(editor.state.doc.content.size - 1, value);
const remote = (editor: Editor, value: string) =>
  editor.view.dispatch(editor.state.tr.insertText(value, 1).setMeta("y-sync$", { isChangeOrigin: true }));

describe("useEditor onChange", () => {
  it("debounces local doc changes (default 300 ms) and passes JSON + editor", async () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useEditor({ content: "<p>a</p>", onChange }));
    const editor = result.current!;
    act(() => {
      type(editor, "b");
      type(editor, "c");
    });
    act(() => vi.advanceTimersByTime(299));
    expect(onChange).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onChange).toHaveBeenCalledTimes(1);
    const [json, instance] = onChange.mock.calls[0] as [JSONContent, Editor];
    expect(instance).toBe(editor);
    expect(JSON.stringify(json)).toContain("abc");
  });

  it("skips selection-only and remote (y-sync) transactions unless includeRemote", () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useEditor({ content: "<p>a</p>", onChange, onChangeDebounceMs: 10 }));
    const editor = result.current!;
    act(() => {
      editor.commands.setTextSelection(1);
      remote(editor, "r");
      vi.advanceTimersByTime(50);
    });
    expect(onChange).not.toHaveBeenCalled();

    const withRemote = vi.fn();
    const second = renderHook(() =>
      useEditor({ content: "<p>a</p>", onChange: withRemote, onChangeDebounceMs: 10, includeRemote: true }),
    );
    act(() => {
      remote(second.result.current!, "r");
      vi.advanceTimersByTime(50);
    });
    expect(withRemote).toHaveBeenCalledTimes(1);
  });

  it("flushes a pending change on unmount", () => {
    const onChange = vi.fn();
    const { result, unmount } = renderHook(() => useEditor({ content: "<p>a</p>", onChange }));
    act(() => {
      type(result.current!, "b");
    });
    unmount();
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe("useAutosave", () => {
  function setup(save: (json: JSONContent) => Promise<void>, debounceMs = 100) {
    const editor = createEditor(doc(p(text("a"))));
    const hook = renderHook(() => useAutosave(editor, save, { debounceMs }));
    return { editor, ...hook };
  }

  it("goes idle → dirty → saving → saved, after the debounce", async () => {
    let finish!: () => void;
    const save = vi.fn((_json: JSONContent) => new Promise<void>((resolve) => (finish = resolve)));
    const { editor, result } = setup(save);
    expect(result.current.status).toBe("idle");
    act(() => {
      type(editor, "b");
    });
    expect(result.current.status).toBe("dirty");
    await act(async () => vi.advanceTimersByTime(100));
    expect(result.current.status).toBe("saving");
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(result.current.status).toBe("saved");
    expect(result.current.lastSavedAt).toBeInstanceOf(Date);
    editor.destroy();
  });

  it("never runs two saves at once; edits during a save coalesce into one follow-up", async () => {
    const finishers: (() => void)[] = [];
    let running = 0;
    let maxRunning = 0;
    const save = vi.fn(
      (_json: JSONContent) =>
        new Promise<void>((resolve) => {
          running += 1;
          maxRunning = Math.max(maxRunning, running);
          finishers.push(() => {
            running -= 1;
            resolve();
          });
        }),
    );
    const { editor, result } = setup(save);
    act(() => {
      type(editor, "b");
    });
    await act(async () => vi.advanceTimersByTime(100));
    // Three edits while the first save is in flight.
    act(() => {
      type(editor, "c");
      type(editor, "d");
      type(editor, "e");
    });
    await act(async () => vi.advanceTimersByTime(500));
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => finishers[0]());
    expect(save).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(save.mock.calls[1][0])).toContain("abcde");
    await act(async () => finishers[1]());
    expect(maxRunning).toBe(1);
    expect(result.current.status).toBe("saved");
    editor.destroy();
  });

  it("reports errors and retries on the next flush", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    const { editor, result } = setup(save);
    act(() => {
      type(editor, "b");
    });
    await act(async () => vi.advanceTimersByTime(100));
    expect(result.current.status).toBe("error");
    expect(result.current.error?.message).toBe("offline");
    await act(async () => result.current.flush());
    expect(save).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("saved");
    expect(result.current.error).toBeNull();
    editor.destroy();
  });

  it("flush saves now; nothing to save means no call", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { editor, result } = setup(save, 10_000);
    await act(async () => result.current.flush());
    expect(save).not.toHaveBeenCalled();
    act(() => {
      type(editor, "b");
    });
    await act(async () => result.current.flush());
    expect(save).toHaveBeenCalledTimes(1);
    editor.destroy();
  });

  it("flushes on unmount, on beforeunload and when the page is hidden", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { editor, unmount } = setup(save, 10_000);
    act(() => {
      type(editor, "b");
    });
    await act(async () => window.dispatchEvent(new Event("beforeunload")));
    expect(save).toHaveBeenCalledTimes(1);

    act(() => {
      type(editor, "c");
    });
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    await act(async () => document.dispatchEvent(new Event("visibilitychange")));
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    expect(save).toHaveBeenCalledTimes(2);

    act(() => {
      type(editor, "d");
    });
    unmount();
    expect(save).toHaveBeenCalledTimes(3);
    editor.destroy();
  });

  it("ignores remote (y-sync) changes by default", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { editor, result } = setup(save);
    act(() => remote(editor, "r"));
    await act(async () => vi.advanceTimersByTime(500));
    expect(save).not.toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
    editor.destroy();
  });
});

describe("R7: autosave edge cases", () => {
  function collabEditor(document = new Y.Doc()) {
    const editor = new Editor({
      extensions: [...createEditorExtensions({ history: false }), Collaboration.configure({ document })],
    });
    return { editor, document };
  }

  it("the unmount flush saves the latest JSON even when the editor was destroyed first", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const editor = createEditor(doc(p(text("a"))));
    const { unmount } = renderHook(() => useAutosave(editor, save, { debounceMs: 10_000 }));
    act(() => {
      type(editor, "b");
    });
    editor.destroy();
    unmount();
    await act(async () => {});
    expect(save).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(save.mock.calls[0][0])).toContain("ab");
  });

  it("onChange: the unmount flush also survives an earlier destroy", () => {
    const onChange = vi.fn();
    const { result, unmount } = renderHook(() => useEditor({ content: "<p>a</p>", onChange }));
    act(() => {
      type(result.current!, "b");
    });
    result.current!.destroy();
    unmount();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(onChange.mock.calls[0][0])).toContain("ab");
  });

  it("local Yjs undo/redo is a local change; a collaborator's edit is not", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { editor, document } = collabEditor();
    renderHook(() => useAutosave(editor, save, { debounceMs: 10 }));
    act(() => {
      editor.commands.insertContent("hello");
    });
    await act(async () => vi.advanceTimersByTime(50));
    expect(save).toHaveBeenCalledTimes(1);

    act(() => {
      editor.commands.undo();
    });
    await act(async () => vi.advanceTimersByTime(50));
    expect(save).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(save.mock.calls[1][0])).not.toContain("hello");

    act(() => {
      editor.commands.redo();
    });
    await act(async () => vi.advanceTimersByTime(50));
    expect(save).toHaveBeenCalledTimes(3);

    // A collaborator's edit (an update from another Y.Doc) is still remote.
    const other = new Y.Doc();
    Y.applyUpdate(other, Y.encodeStateAsUpdate(document));
    other.getXmlFragment("default").insert(0, [new Y.XmlElement("paragraph")]);
    act(() => Y.applyUpdate(document, Y.encodeStateAsUpdate(other, Y.encodeStateVector(document)), "provider"));
    await act(async () => vi.advanceTimersByTime(50));
    expect(save).toHaveBeenCalledTimes(3);
    editor.destroy();
  });

  it("a late-loaded grammar re-highlights without counting as an edit or an undo step", async () => {
    vi.useRealTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    // Ends with a paragraph, so the trailing-node plugin has nothing to add.
    const editor = createEditor({
      type: "doc",
      content: [{ type: "codeBlock", attrs: { language: "go" }, content: [text("x := 1")] }, p()],
    });
    renderHook(() => useAutosave(editor, save, { debounceMs: 10 }));
    const seen: Transaction[] = [];
    editor.on("transaction", ({ transaction }) => seen.push(transaction));
    highlightWhenLoaded(editor, () => 0, "go");
    await loadCodeLanguage("go");
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(seen).toHaveLength(1);
    expect(seen[0].getMeta("addToHistory")).toBe(false);
    expect(isLocalDocChange(seen[0])).toBe(false);
    expect(save).not.toHaveBeenCalled();
    editor.destroy();
  });
});

describe("R3: autosave across editor swaps", () => {
  function deferred() {
    let resolve!: () => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<void>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  const saved = (save: ReturnType<typeof vi.fn>, needle: string) =>
    save.mock.calls.some((call) => JSON.stringify(call[0]).includes(needle));

  it("saves the new editor after a swap without another keystroke", async () => {
    const first = deferred();
    const save = vi.fn((json: JSONContent) => (JSON.stringify(json).includes("a1") ? first.promise : Promise.resolve()));
    const editorA = createEditor(doc(p(text("a"))));
    const editorB = createEditor(doc(p(text("b"))));
    const { rerender } = renderHook(({ editor }) => useAutosave(editor, save, { debounceMs: 100 }), {
      initialProps: { editor: editorA },
    });
    act(() => type(editorA, "1"));
    await act(async () => vi.advanceTimersByTime(100));
    expect(save).toHaveBeenCalledTimes(1);

    rerender({ editor: editorB });
    act(() => type(editorB, "2"));
    await act(async () => vi.advanceTimersByTime(100));
    expect(saved(save, "b2")).toBe(true);

    await act(async () => first.resolve());
    editorA.destroy();
    editorB.destroy();
  });

  it("flush() during the swap saves the new editor's latest content", async () => {
    const first = deferred();
    const save = vi.fn((json: JSONContent) => (JSON.stringify(json).includes("a1") ? first.promise : Promise.resolve()));
    const editorA = createEditor(doc(p(text("a"))));
    const editorB = createEditor(doc(p(text("b"))));
    const { result, rerender } = renderHook(({ editor }) => useAutosave(editor, save, { debounceMs: 10_000 }), {
      initialProps: { editor: editorA },
    });
    act(() => type(editorA, "1"));
    await act(async () => vi.advanceTimersByTime(10_000));
    rerender({ editor: editorB });
    act(() => type(editorB, "2"));
    const flushed = result.current.flush();
    await act(async () => first.resolve());
    await act(async () => flushed);
    expect(saved(save, "b2")).toBe(true);
    editorA.destroy();
    editorB.destroy();
  });

  it("a save failure on the old editor does not block the new one", async () => {
    const first = deferred();
    const save = vi.fn((json: JSONContent) => (JSON.stringify(json).includes("a1") ? first.promise : Promise.resolve()));
    const editorA = createEditor(doc(p(text("a"))));
    const editorB = createEditor(doc(p(text("b"))));
    const { result, rerender } = renderHook(({ editor }) => useAutosave(editor, save, { debounceMs: 100 }), {
      initialProps: { editor: editorA },
    });
    act(() => type(editorA, "1"));
    await act(async () => vi.advanceTimersByTime(100));
    rerender({ editor: editorB });
    act(() => type(editorB, "2"));
    await act(async () => vi.advanceTimersByTime(100));
    await act(async () => first.reject(new Error("old failed")));
    expect(saved(save, "b2")).toBe(true);
    expect(result.current.status).toBe("saved");
    expect(result.current.error).toBeNull();
    editorA.destroy();
    editorB.destroy();
  });

  it("unmount mid-save does not update state after unmount", async () => {
    const errors: unknown[][] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      errors.push(args);
    });
    const first = deferred();
    const save = vi.fn(() => first.promise);
    const editor = createEditor(doc(p(text("a"))));
    const { unmount } = renderHook(() => useAutosave(editor, save, { debounceMs: 100 }));
    act(() => type(editor, "b"));
    await act(async () => vi.advanceTimersByTime(100));
    unmount();
    await act(async () => first.resolve());
    const warning = errors.flat().map(String).join(" ");
    expect(warning).not.toMatch(/unmounted|Can't perform a React state update/i);
    spy.mockRestore();
    editor.destroy();
  });
});

// Audit 2026-11-15 (FIX_PROGRESS "Round 7 audit", C1).
describe("audit 2026-11-15: autosave", () => {
  it("C1 saves the last edit when the hook unmounts before the editor is destroyed mid-save", async () => {
    let finish: () => void = () => {};
    const save = vi.fn((_json: JSONContent) => new Promise<void>((resolve) => (finish = resolve)));
    const editor = createEditor(doc(p(text("a"))));
    const { unmount } = renderHook(() => useAutosave(editor, save, { debounceMs: 10 }));
    act(() => {
      type(editor, "b");
    });
    await act(async () => vi.advanceTimersByTime(20));
    expect(save).toHaveBeenCalledTimes(1);
    act(() => {
      type(editor, "c");
    });
    unmount();
    editor.destroy();
    await act(async () => {
      finish();
      await vi.advanceTimersByTimeAsync(100);
    });
    finish();
    await act(async () => vi.advanceTimersByTimeAsync(100));
    expect(JSON.stringify(save.mock.calls.at(-1)?.[0])).toContain("abc");
  });
});
