import { Editor } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AskAI, setAskAIPreviewContent } from "../../../editor-core/ai/AskAIExtension";
import { allowWhileLocked } from "../../../editor-core/lock/EditorLock";
import { createEditorExtensions } from "../../../editor-core/schema/extensions";
import { ai } from "./aiAddon";
import { aiAutocompleteKey, autocompletePrefix, cleanSuggestion } from "./autocomplete";
import type { AskAIRequest, AskAITransport } from "./transport";

const editors: Editor[] = [];

function mount(transport: AskAITransport, debounceMs = 20) {
  const element = document.createElement("div");
  const editor = new Editor({
    element,
    extensions: [
      ...createEditorExtensions(),
      ...ai({ transport, autocomplete: { debounceMs } }).extensions,
    ],
    content: "<p></p>",
  });
  editors.push(editor);
  return editor;
}

function press(editor: Editor, key: string) {
  const event = new KeyboardEvent("keydown", { key, cancelable: true });
  return editor.view.someProp("handleKeyDown", (handler) => handler(editor.view, event)) ?? false;
}

afterEach(() => {
  vi.useRealTimers();
  for (const editor of editors.splice(0)) editor.destroy();
});

describe("autocomplete helpers", () => {
  it("reads the text before the caret and drops a repeated prefix", () => {
    const editor = mount(async function* () {});
    editor.commands.insertContent("Hello");
    expect(autocompletePrefix(editor.state.doc, editor.state.selection.from)).toBe("Hello");
    expect(cleanSuggestion("Hello", "Hello there\nmore")).toBe(" there");
    expect(cleanSuggestion("Hello", " there")).toBe(" there");
  });
});

describe("ghost text", () => {
  it("stays off unless autocomplete is enabled, and makes no request", () => {
    expect(ai().extensions.some((entry) => entry.name === "aiAutocomplete")).toBe(false);
    expect(ai({ autocomplete: true }).extensions.some((entry) => entry.name === "aiAutocomplete")).toBe(true);
  });

  it("shows a suggestion after a pause, accepts it with Tab, and dismisses it with Escape", async () => {
    const requests: AskAIRequest[] = [];
    const editor = mount(async function* (request) {
      requests.push(request);
      yield " there";
    });
    vi.useFakeTimers();
    editor.commands.insertContent("Hello");
    await vi.advanceTimersByTimeAsync(20);
    expect(requests.map((request) => request.action)).toEqual(["autocomplete"]);
    expect(requests[0]?.text).toBe("Hello");
    expect(editor.view.dom.querySelector(".ai-ghost")?.textContent).toBe(" there");

    expect(press(editor, "Escape")).toBe(true);
    expect(editor.view.dom.querySelector(".ai-ghost")).toBeNull();
    expect(editor.getText()).toBe("Hello");

    editor.commands.insertContent("!");
    await vi.advanceTimersByTimeAsync(20);
    expect(editor.view.dom.querySelector(".ai-ghost")?.textContent).toBe(" there");
    expect(press(editor, "Tab")).toBe(true);
    expect(editor.getText()).toBe("Hello! there");
    expect(aiAutocompleteKey.getState(editor.state)).toBeNull();
  });

  it("keeps a pending suggestion when a lazy plugin registers during debounce", async () => {
    const requests: AskAIRequest[] = [];
    const editor = mount(async function* (request) {
      requests.push(request);
      yield " there";
    });
    vi.useFakeTimers();
    editor.commands.insertContent("Hello");
    await vi.advanceTimersByTimeAsync(10);
    editor.registerPlugin(new Plugin({}));
    await vi.advanceTimersByTimeAsync(10);
    expect(requests.map((request) => request.text)).toEqual(["Hello"]);
    expect(editor.view.dom.querySelector(".ai-ghost")?.textContent).toBe(" there");
  });

  it("cancels pending autocomplete when the editor is destroyed", async () => {
    const requests: AskAIRequest[] = [];
    const editor = mount(async function* (request) {
      requests.push(request);
      yield " there";
    });
    vi.useFakeTimers();
    editor.commands.insertContent("Hello");
    editor.destroy();
    await vi.advanceTimersByTimeAsync(20);
    expect(requests).toEqual([]);
  });

  it("aborts the in-flight request when the user types", async () => {
    const signals: AbortSignal[] = [];
    let release: ((text: string) => void) | undefined;
    const editor = mount(async function* (_request, { signal }) {
      signals.push(signal);
      const text = await new Promise<string>((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        release = resolve;
      });
      yield text;
    });
    vi.useFakeTimers();
    editor.commands.insertContent("Hello");
    await vi.advanceTimersByTimeAsync(20);
    expect(signals).toHaveLength(1);
    editor.commands.insertContent("!");
    expect(signals[0]?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(20);
    expect(signals).toHaveLength(2);
    release?.("?");
    await vi.advanceTimersByTimeAsync(0);
    expect(editor.view.dom.querySelector(".ai-ghost")?.textContent).toBe("?");
  });

  it("does not request when the editor is read-only or locked", async () => {
    const requests: string[] = [];
    const editor = mount(async function* (request) {
      requests.push(request.action);
      yield "x";
    });
    vi.useFakeTimers();
    editor.setEditable(false);
    editor.view.dispatch(editor.state.tr.insertText("Hi"));
    await vi.advanceTimersByTimeAsync(20);
    expect(requests).toEqual([]);

    editor.setEditable(true);
    editor.commands.lockEditor("review");
    editor.view.dispatch(allowWhileLocked(editor.state.tr.insertText("Hi")));
    await vi.advanceTimersByTimeAsync(20);
    expect(requests).toEqual([]);
  });
});

describe("grammar diff preview", () => {
  it("shows deletions and insertions for a fix-grammar preview", () => {
    const element = document.createElement("div");
    const editor = new Editor({
      element,
      extensions: [...createEditorExtensions(), AskAI],
      content: "<p>Helo</p>",
    });
    editors.push(editor);
    editor.commands.showAskAIPreview({ placement: "replace", from: 1, to: 5, diff: "Helo" });
    setAskAIPreviewContent(editor, "Hello", false);
    expect(editor.view.dom.querySelector(".ai-diff del")?.textContent).toBe("Helo");
    expect(editor.view.dom.querySelector(".ai-diff ins")?.textContent).toBe("Hello");
  });
});
