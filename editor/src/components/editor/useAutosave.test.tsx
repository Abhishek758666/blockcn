import { act, renderHook } from "@testing-library/react";
import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAutosave } from "@/components/editor/useAutosave";
import { useEditor } from "@/components/editor/useEditor";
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
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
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
