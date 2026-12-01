// P2 acceptance test: render the demo editor with a fake locale where every
// message starts with "§", open each piece of chrome, and fail on any visible
// text (or accessible name / placeholder) that didn't come from the messages.
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => {};
if (typeof window.PointerEvent === "undefined") {
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? "mouse";
    }
  }
  window.PointerEvent = PointerEventPolyfill as unknown as typeof PointerEvent;
}
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEditor } from "@/components/editor/useEditor";
import { EditorPage, LOCAL_EXTENSIONS } from "@/demo/EditorPage";
import { defaultMessages, type PartialMessages } from "@/editor-core/i18n/messages";
import { getUploadManager, insertMediaFiles } from "@/components/editor/mediaUpload";

afterEach(() => cleanup());

/** Every string in `value`, prefixed with §. */
function prefixed<T>(value: T): T {
  if (typeof value === "string") return `§${value}` as T;
  if (Array.isArray(value)) return value.map(prefixed) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, prefixed(inner)])) as T;
  }
  return value;
}

const FAKE_LOCALE = prefixed(defaultMessages) as PartialMessages;

function Demo({ onEditor }: { onEditor: (editor: Editor) => void }) {
  const editor = useEditor({ extensions: LOCAL_EXTENSIONS, content: "" });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return (
    <TooltipProvider>
      <EditorPage editor={editor} messages={FAKE_LOCALE} />
    </TooltipProvider>
  );
}

const ATTRIBUTES = ["aria-label", "placeholder", "title", "data-placeholder", "aria-valuetext"];

/** Text that has letters but no § prefix, outside user content and the demo's own controls. */
function untranslated(): string[] {
  const problems: string[] = [];
  const ignored = (element: Element | null) =>
    !element ||
    element.closest("[data-i18n-ignore]") !== null ||
    // User content: inside the editor but not in node-view chrome.
    (element.closest(".ProseMirror") !== null && element.closest('[contenteditable="false"]') === null) ||
    element.closest('script, style, svg, .katex, [translate="no"]') !== null;
  const check = (value: string | null, where: string) => {
    const trimmed = value?.trim();
    if (!trimmed || !/\p{L}/u.test(trimmed) || trimmed.includes("§")) return;
    problems.push(`${where}: ${JSON.stringify(trimmed)}`);
  };

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (ignored(node.parentElement)) continue;
    check(node.textContent, `text in <${node.parentElement?.tagName.toLowerCase()}>`);
  }
  for (const element of document.body.querySelectorAll("*")) {
    for (const attribute of ATTRIBUTES) {
      const value = element.getAttribute(attribute);
      if (value === null) continue;
      // data-placeholder lives on editor content nodes.
      if (attribute !== "data-placeholder" && ignored(element)) continue;
      if (attribute === "data-placeholder" && element.closest("[data-i18n-ignore]")) continue;
      check(value, `${attribute} on <${element.tagName.toLowerCase()}>`);
    }
  }
  return [...new Set(problems)];
}

async function mount() {
  let editor!: Editor;
  render(<Demo onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  return editor;
}

describe("P2: every string in the chrome comes from messages", () => {
  it("initial chrome and the empty-document placeholder", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.focus();
    });
    expect(untranslated()).toEqual([]);
  });

  it("node-view chrome of every block", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.setContent({
        type: "doc",
        content: [
          { type: "image" },
          { type: "videoBlock" },
          { type: "audioBlock" },
          { type: "fileBlock" },
          { type: "linkBlock" },
          { type: "tocBlock" },
          { type: "toggle", content: [{ type: "paragraph" }] },
          { type: "callout", attrs: { emoji: "💡", color: "yellow" }, content: [{ type: "paragraph" }] },
          { type: "codeBlock", attrs: { language: null } },
          {
            type: "columns",
            content: [
              { type: "column", attrs: { width: 50 }, content: [{ type: "paragraph" }] },
              { type: "column", attrs: { width: 50 }, content: [{ type: "paragraph" }] },
            ],
          },
          {
            type: "table",
            content: [
              {
                type: "tableRow",
                content: [{ type: "tableCell", content: [{ type: "paragraph" }] }],
              },
            ],
          },
          { type: "heading", attrs: { level: 1 } },
          { type: "paragraph" },
        ],
      });
    });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(untranslated()).toEqual([]);
  });

  it("the formatting toolbar and its popovers", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.setContent("<p>Hello world</p>");
      editor.commands.focus();
      editor.commands.setTextSelection({ from: 1, to: 6 });
    });
    await screen.findByRole("button", { name: "§Bold" });
    for (const name of ["§Text color", "§Highlight", "§Link"]) {
      fireEvent.mouseDown(screen.getByRole("button", { name }));
      fireEvent.click(screen.getByRole("button", { name }));
      await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
      expect(untranslated()).toEqual([]);
    }
  });

  it("the slash menu", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.focus();
      editor.commands.insertContent("/");
    });
    await waitFor(() => expect(document.querySelector('[data-slot="slash-menu"]')).not.toBeNull());
    expect(untranslated()).toEqual([]);
    act(() => {
      editor.commands.insertContent("zzzzzz");
    });
    await waitFor(() => expect(document.body.textContent).toContain("§No matching blocks"));
    expect(untranslated()).toEqual([]);
  });

  it("the export menu", async () => {
    await mount();
    const trigger = screen.getByRole("button", { name: "§File" });
    fireEvent.pointerDown(trigger, { button: 0, pointerType: "mouse" });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    await screen.findByText("§Import…");
    expect(untranslated()).toEqual([]);
  });

  it("the Ask AI panel", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.setContent("<p>Hello world</p>");
      editor.commands.openAskAI({ mode: "selection", from: 1, to: 6 });
    });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(untranslated()).toEqual([]);
  });

  it("table and media toolbars", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.setContent({
        type: "doc",
        content: [
          { type: "table", content: [{ type: "tableRow", content: [{ type: "tableCell", content: [{ type: "paragraph" }] }] }] },
          { type: "image", attrs: { src: "https://x.test/a.png" } },
          { type: "paragraph" },
        ],
      });
      editor.commands.focus();
      editor.commands.setTextSelection(3);
    });
    // Let the editor's deferred focus land first: focus moving after the menu opens would close it.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
    // The caret's cell shows its grips; the row grip opens the row menu.
    fireEvent.click(await screen.findByRole("button", { name: "§Row options" }), { detail: 0 });
    await screen.findByRole("menu", { name: "§Row options" });
    expect(untranslated()).toEqual([]);
    act(() => {
      fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    });
    act(() => {
      let imagePos = 0;
      editor.state.doc.forEach((node, offset) => {
        if (node.type.name === "image") imagePos = offset;
      });
      editor.commands.setNodeSelection(imagePos);
    });
    await screen.findByRole("button", { name: "§Alt text" });
    expect(screen.queryByRole("button", { name: "§Background color" })).toBeNull();
    fireEvent.mouseDown(screen.getByRole("button", { name: "§Alt text" }));
    fireEvent.click(screen.getByRole("button", { name: "§Alt text" }));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(untranslated()).toEqual([]);
    act(() => {
      editor.commands.setContent({
        type: "doc",
        content: [
          { type: "videoBlock", attrs: { src: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } },
          { type: "paragraph" },
        ],
      });
      let videoPos = 0;
      editor.state.doc.forEach((node, offset) => {
        if (node.type.name === "videoBlock") videoPos = offset;
      });
      editor.commands.setNodeSelection(videoPos);
    });
    await screen.findByRole("button", { name: "§Align left" });
    expect(screen.queryByRole("button", { name: "§Background color" })).toBeNull();
    act(() => {
      editor.commands.setContent({
        type: "doc",
        content: [
          { type: "audioBlock", attrs: { src: "https://x.test/a.mp3" } },
          { type: "paragraph" },
        ],
      });
      let audioPos = 0;
      editor.state.doc.forEach((node, offset) => {
        if (node.type.name === "audioBlock") audioPos = offset;
      });
      editor.commands.setNodeSelection(audioPos);
    });
    await screen.findByRole("button", { name: "§Background color" });
    fireEvent.mouseDown(screen.getByRole("button", { name: "§Background color" }));
    fireEvent.click(screen.getByRole("button", { name: "§Background color" }));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(untranslated()).toEqual([]);
  });

  it("mention and emoji popups, including their empty states", async () => {
    const editor = await mount();
    for (const trigger of ["@", "@zzzz", ":", ":zzzz"]) {
      act(() => {
        editor.commands.setContent("<p></p>");
        editor.commands.focus("end");
        editor.commands.insertContent(trigger);
      });
      await waitFor(() => expect(document.querySelector(".suggestion-list")).not.toBeNull());
      expect(untranslated()).toEqual([]);
    }
  });

  it("upload error state and refused-file notice", async () => {
    const editor = await mount();
    const manager = getUploadManager(editor)!;
    act(() => {
      editor.commands.setContent("<p></p>");
      // A file the default limits refuse, and an upload that fails.
      insertMediaFiles(editor.view, manager, [new File(["x"], "a.exe", { type: "application/x-msdownload" })]);
    });
    await screen.findByRole("alert");
    expect(untranslated()).toEqual([]);
  });

  it("the side menu dropdown", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.setContent("<h2>Heading</h2>");
      editor.commands.openBlockMenu();
    });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    const handle = await screen.findByRole("button", { name: "§Open block menu / drag to reorder", hidden: true });
    fireEvent.keyDown(handle, { key: "Enter" });
    await screen.findByText("§Duplicate");
    expect(untranslated()).toEqual([]);
  });
});

describe("P2: messages without Editor.Root", () => {
  it("createEditorExtensions({ messages }) sets the placeholder and slash text", async () => {
    const { createEditorExtensions } = await import("@/editor-core/schema/extensions");
    const { getMessages } = await import("@/editor-core/i18n/I18n");
    const { Editor: TiptapEditor } = await import("@tiptap/core");
    const editor = new TiptapEditor({
      extensions: createEditorExtensions({ messages: { placeholder: { paragraph: "Écrivez…" } } }),
    });
    expect(getMessages(editor).placeholder.paragraph).toBe("Écrivez…");
    expect(getMessages(editor).placeholder.heading).toBe("Heading");
    editor.destroy();
  });
});

describe("R8: Editor.Root without messages", () => {
  it("keeps messages configured on the extensions, for the editor and the React chrome", async () => {
    const { createEditorExtensions } = await import("@/editor-core/schema/extensions");
    const { getMessages } = await import("@/editor-core/i18n/I18n");
    const { Editor: EditorUI } = await import("@/components/editor/Editor");
    const { useMessages } = await import("@/components/editor/messagesContext");
    let editor!: Editor;
    const Label = () => <span data-testid="label">{useMessages().editor.label}</span>;
    function App() {
      const instance = useEditor({
        extensions: createEditorExtensions({ messages: { editor: { label: "Éditeur" }, placeholder: { paragraph: "Écrivez…" } } }),
      });
      useEffect(() => {
        if (instance) editor = instance;
      }, [instance]);
      return (
        <EditorUI.Root editor={instance}>
          <Label />
        </EditorUI.Root>
      );
    }
    render(<App />);
    await waitFor(() => expect(editor).toBeDefined());
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(getMessages(editor).placeholder.paragraph).toBe("Écrivez…");
    expect(screen.getByTestId("label").textContent).toBe("Éditeur");
    expect(editor.view.dom.getAttribute("aria-label")).toBe("Éditeur");
  });
});
