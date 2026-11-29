// P5: accessibility. axe on the rendered demo, plus keyboard behaviour axe can't see.
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import axe from "axe-core";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Pin } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { EditorContent } from "@tiptap/react";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { TableToolbar } from "@/components/editor/TableToolbar";
import { TableHandleMenu } from "@/components/editor/TableHandleMenu";
import { tableExtensions } from "@/components/editor/tableExtensions";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { mountBlockcnEditor } from "@/editor-vanilla/mount";
import { useEditor } from "@/components/editor/useEditor";
import { EditorPage, LOCAL_EXTENSIONS } from "@/demo/EditorPage";
import { AiCommentReply } from "@/components/editor/ai/commentReply";
import { createCommentThread } from "@/components/editor/comments/commentActions";
import { createCommentExtensions } from "@/components/editor/comments/comments";
import { CommentThreadView } from "@/components/editor/comments/CommentThreadView";
import { CollaborationPresence } from "@/components/editor/collaboration/CollaborationPresence";
import { SyncStatus } from "@/components/editor/collaboration/SyncStatus";
import { WebSocketStatus } from "@hocuspocus/provider";
import type { CollaborationSession } from "@/components/editor/collaboration/useCollaboration";

afterEach(() => {
  cleanup();
  document.querySelectorAll(".blockcn-vanilla").forEach((node) => node.remove());
});

function Demo({ onEditor }: { onEditor: (editor: Editor) => void }) {
  const editor = useEditor({ extensions: LOCAL_EXTENSIONS, content: "" });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return (
    <TooltipProvider>
      <main>
        <EditorPage editor={editor} />
      </main>
    </TooltipProvider>
  );
}

async function mount() {
  let editor!: Editor;
  render(<Demo onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  return editor;
}

/** Serious and critical axe violations, as "rule: target" strings. */
async function seriousViolations(): Promise<string[]> {
  const results = await axe.run(document.body, {
    // jsdom has no layout or colours to measure.
    rules: { "color-contrast": { enabled: false } },
    resultTypes: ["violations"],
  });
  return results.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")} — ${node.failureSummary}`));
}

const tick = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

describe("P5: axe on the demo", () => {
  it("with the formatting toolbar open", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.setContent("<p>Hello world</p>");
      editor.commands.focus();
      editor.commands.setTextSelection({ from: 1, to: 6 });
    });
    await screen.findByRole("toolbar", { name: "Formatting" });
    expect(await seriousViolations()).toEqual([]);
  });

  it("with a custom formatting toolbar", async () => {
    let editor!: Editor;
    function Custom() {
      const instance = useEditor({ extensions: editorExtensions, content: "<p>Hello world</p>" });
      useEffect(() => {
        if (instance) editor = instance;
      }, [instance]);
      if (!instance) return null;
      return (
        <main>
          <EditorContent editor={instance} />
          <FormattingToolbar editor={instance} shouldShow={() => true}>
            <FormattingToolbar.Bold />
            <FormattingToolbar.Button icon={Pin} label="Pin" onClick={() => {}} />
          </FormattingToolbar>
        </main>
      );
    }
    render(<Custom />);
    await waitFor(() => expect(editor).toBeDefined());
    act(() => {
      editor.commands.focus();
      editor.commands.setTextSelection({ from: 1, to: 6 });
    });
    await screen.findByRole("button", { name: "Pin" });
    expect(await seriousViolations()).toEqual([]);
  });

  it("with a custom table toolbar", async () => {
    let editor!: Editor;
    function Custom() {
      const instance = useEditor({
        extensions: [...editorExtensions, ...tableExtensions],
        content: "<p>Hello</p>",
      });
      useEffect(() => {
        if (instance) editor = instance;
      }, [instance]);
      if (!instance) return null;
      return (
        <TooltipProvider>
          <main>
            <EditorContent editor={instance} />
            <TableToolbar editor={instance} items={["addRow", "deleteRow"]} />
          </main>
        </TooltipProvider>
      );
    }
    render(<Custom />);
    await waitFor(() => expect(editor).toBeDefined());
    act(() => {
      editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: false }).run();
    });
    await screen.findByRole("toolbar", { name: "Table" });
    expect(await seriousViolations()).toEqual([]);
  });

  it("with a table row grip and its menu open", async () => {
    let editor!: Editor;
    function Custom() {
      const instance = useEditor({
        extensions: [...editorExtensions, ...tableExtensions],
        content: "<p>Hello</p>",
      });
      useEffect(() => {
        if (instance) editor = instance;
      }, [instance]);
      if (!instance) return null;
      return (
        <TooltipProvider>
          <main>
            <EditorContent editor={instance} />
            <TableHandleMenu editor={instance} />
          </main>
        </TooltipProvider>
      );
    }
    render(<Custom />);
    await waitFor(() => expect(editor).toBeDefined());
    act(() => {
      editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run();
    });
    fireEvent.click(await screen.findByRole("button", { name: "Row options" }), { detail: 0 });
    await screen.findByRole("menu", { name: "Row options" });
    expect(await seriousViolations()).toEqual([]);
  });

  it("with a code block's filename, line numbers, and highlight fields", async () => {
    let editor!: Editor;
    function Custom() {
      const instance = useEditor({
        extensions: editorExtensions,
        content: {
          type: "doc",
          content: [{ type: "codeBlock", content: [{ type: "text", text: "alpha" }] }],
        },
      });
      useEffect(() => {
        if (instance) editor = instance;
      }, [instance]);
      if (!instance) return null;
      return (
        <main>
          <EditorContent editor={instance} />
        </main>
      );
    }
    render(<Custom />);
    await waitFor(() => expect(editor).toBeDefined());
    act(() => {
      editor.commands.focus();
      editor.commands.setTextSelection(2);
    });
    await screen.findByRole("button", { name: "Line numbers" });
    expect(await seriousViolations()).toEqual([]);
  });

  it("with a callout's type and icon controls", async () => {
    let editor!: Editor;
    function Custom() {
      const instance = useEditor({
        extensions: editorExtensions,
        content: {
          type: "doc",
          content: [{ type: "callout", content: [{ type: "paragraph", content: [{ type: "text", text: "Note" }] }] }],
        },
      });
      useEffect(() => {
        if (instance) editor = instance;
      }, [instance]);
      if (!instance) return null;
      return (
        <main>
          <EditorContent editor={instance} />
        </main>
      );
    }
    render(<Custom />);
    await waitFor(() => expect(editor).toBeDefined());
    act(() => {
      editor.commands.focus();
      editor.commands.setTextSelection(3);
    });
    await screen.findByRole("button", { name: "Callout icon" });
    expect(await seriousViolations()).toEqual([]);
  });

  it("with presence avatars and the sync status", async () => {
    const states = new Map([
      [1, { user: { name: "Ada", color: "#ef4444" }, cursor: null }],
      [2, { user: { name: "Grace", color: "#22c55e" }, cursor: null }],
    ]);
    const session = {
      provider: { awareness: { clientID: 1, getStates: () => states, on() {}, off() {} } },
      doc: {},
    } as unknown as CollaborationSession;
    render(
      <main>
        <CollaborationPresence session={session} status={WebSocketStatus.Connected} connection="connected" />
        <SyncStatus status="saved" pendingChanges={0} />
      </main>,
    );
    await screen.findByRole("button", { name: "Follow Grace" });
    expect(await seriousViolations()).toEqual([]);
  });

  it("with a suggested comment reply", async () => {
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: [
        ...editorExtensions,
        ...createCommentExtensions({ getCurrentUser: () => ({ id: "ada", name: "Ada" }) }),
        AiCommentReply.configure({ endpoint: "/api/ai", transport: async function* () {} }),
      ],
      content: "<p>Hello world</p>",
    });
    const thread = createCommentThread(editor, "Note", { from: 1, to: 6 });
    if (!thread) throw new Error("thread was not created");
    render(
      <main>
        <CommentThreadView editor={editor} thread={thread} canComment />
      </main>,
    );
    await screen.findByRole("button", { name: "Suggest a reply" });
    expect(await seriousViolations()).toEqual([]);
    editor.destroy();
  });

  it("with the vanilla toolbar", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const mounted = mountBlockcnEditor(host, { content: "<p>Hello</p>" });
    try {
      await screen.findByRole("toolbar", { name: "Formatting" });
      expect(await seriousViolations()).toEqual([]);
    } finally {
      mounted.destroy();
      host.remove();
    }
  });

  it("with the slash menu open", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.focus();
      editor.commands.insertContent("/");
    });
    await waitFor(() => expect(document.querySelector("[cmdk-root]")).not.toBeNull());
    await tick();
    expect(await seriousViolations()).toEqual([]);
  });

  it("with media blocks (empty and filled), columns and a toggle", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.setContent({
        type: "doc",
        content: [
          { type: "image" },
          { type: "image", attrs: { src: "https://x.test/a.png", alt: "A cat" } },
          { type: "videoBlock", attrs: { src: "https://x.test/a.mp4" } },
          { type: "fileBlock", attrs: { src: "https://x.test/r.pdf", name: "r.pdf" } },
          { type: "linkBlock", attrs: { src: "https://x.test" } },
          {
            type: "columns",
            content: [
              { type: "column", attrs: { width: 50 }, content: [{ type: "paragraph" }] },
              { type: "column", attrs: { width: 50 }, content: [{ type: "paragraph" }] },
            ],
          },
          { type: "toggle", content: [{ type: "paragraph" }] },
          { type: "paragraph" },
        ],
      });
    });
    await tick();
    expect(await seriousViolations()).toEqual([]);
  });
});

describe("P5: keyboard and ARIA behaviour", () => {
  it("the bubble toolbar is a toolbar with roving tabindex and arrow keys", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.setContent("<p>Hello world</p>");
      editor.commands.focus();
      editor.commands.setTextSelection({ from: 1, to: 6 });
    });
    const toolbar = await screen.findByRole("toolbar", { name: "Formatting" });
    await tick();
    const items = () => [...toolbar.querySelectorAll<HTMLElement>("[data-toolbar-item]")];
    expect(items().length).toBeGreaterThan(5);
    expect(items().filter((item) => item.tabIndex === 0)).toHaveLength(1);

    // Alt+F10 moves focus from the editor into the toolbar.
    act(() => {
      editor.view.someProp("handleKeyDown", (handler) =>
        handler(editor.view, new KeyboardEvent("keydown", { key: "F10", altKey: true })),
      );
    });
    await waitFor(() => expect(document.activeElement).toBe(items()[0]));
    fireEvent.keyDown(items()[0], { key: "ArrowRight" });
    expect(document.activeElement).toBe(items()[1]);
    expect(items()[1].tabIndex).toBe(0);
    expect(items()[0].tabIndex).toBe(-1);
    fireEvent.keyDown(items()[1], { key: "End" });
    expect(document.activeElement).toBe(items().at(-1));
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(document.activeElement).toBe(items()[0]);
    // Escape goes back to the editor with the selection intact.
    fireEvent.keyDown(items()[0], { key: "Escape" });
    await waitFor(() => expect(editor.view.hasFocus() || document.activeElement === editor.view.dom).toBe(true));
    expect(editor.state.selection.from).toBe(1);
    expect(editor.state.selection.to).toBe(6);
  });

  it("closing a toolbar popover returns focus to the editor at the same selection", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.setContent("<p>Hello world</p>");
      editor.commands.focus();
      editor.commands.setTextSelection({ from: 1, to: 6 });
    });
    const trigger = await screen.findByRole("button", { name: "Text color" });
    fireEvent.mouseDown(trigger);
    fireEvent.click(trigger);
    await screen.findByRole("button", { name: "Red" });
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Red" })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(editor.view.dom));
    expect(editor.state.selection.from).toBe(1);
    expect(editor.state.selection.to).toBe(6);
  });

  it("the slash menu is a listbox the editor controls through aria-activedescendant", async () => {
    const editor = await mount();
    const dom = editor.view.dom;
    expect(dom.getAttribute("aria-expanded")).not.toBe("true");
    act(() => {
      editor.commands.focus();
      editor.commands.insertContent("/");
    });
    await waitFor(() => expect(document.querySelector("[cmdk-list]")).not.toBeNull());
    const list = document.querySelector<HTMLElement>("[cmdk-list]")!;
    expect(list.getAttribute("role")).toBe("listbox");
    expect(list.getAttribute("aria-label")).toBe("Blocks");
    await waitFor(() => expect(dom.getAttribute("aria-controls")).toBe(list.id));
    expect(dom.getAttribute("aria-expanded")).toBe("true");
    expect(dom.getAttribute("role")).toBe("combobox");
    const first = dom.getAttribute("aria-activedescendant");
    expect(first && document.getElementById(first)?.getAttribute("role")).toBe("option");

    act(() => {
      editor.view.someProp("handleKeyDown", (handler) => handler(editor.view, new KeyboardEvent("keydown", { key: "ArrowDown" })));
    });
    await waitFor(() => expect(dom.getAttribute("aria-activedescendant")).not.toBe(first));

    act(() => {
      editor.view.someProp("handleKeyDown", (handler) => handler(editor.view, new KeyboardEvent("keydown", { key: "Escape" })));
    });
    act(() => {
      editor.commands.setContent("<p>done</p>");
    });
    await waitFor(() => expect(dom.hasAttribute("aria-controls")).toBe(false));
    expect(dom.getAttribute("aria-expanded")).not.toBe("true");
    expect(dom.getAttribute("role")).toBe("textbox");
  });

  it("mention suggestions are a listbox with an active descendant on the editor", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.focus();
      editor.commands.insertContent("@");
    });
    const list = await waitFor(() => {
      const found = document.querySelector<HTMLElement>(".suggestion-list[role=listbox]");
      expect(found).not.toBeNull();
      return found!;
    });
    await waitFor(() => expect(editor.view.dom.getAttribute("aria-controls")).toBe(list.id));
    const active = editor.view.dom.getAttribute("aria-activedescendant")!;
    expect(document.getElementById(active)?.getAttribute("aria-selected")).toBe("true");
  });

  it("the callout emoji grid can be searched from the keyboard", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.setContent({
        type: "doc",
        content: [{ type: "callout", attrs: { emoji: "💡", color: "yellow" }, content: [{ type: "paragraph" }] }],
      });
    });
    const trigger = await screen.findByRole("button", { name: "Callout icon" });
    fireEvent.pointerDown(trigger, { button: 0, pointerType: "mouse" });
    fireEvent.click(await screen.findByRole("tab", { name: "Emoji" }));
    const search = await screen.findByRole("searchbox", { name: "Search emoji" });
    fireEvent.change(search, { target: { value: "pizza" } });
    const pizza = await screen.findByRole("option", { name: "pizza" });
    pizza.focus();
    fireEvent.keyDown(pizza.closest("[role=listbox]")!, { key: "ArrowRight" });
    expect(pizza.closest("[role=listbox]")?.contains(document.activeElement)).toBe(true);
    expect(screen.getByRole("radiogroup", { name: "Skin tone" })).toBeTruthy();
    const food = screen.getByRole("tab", { name: "Food" });
    food.focus();
    fireEvent.keyDown(food.closest("[role=tablist]")!, { key: "ArrowRight" });
    expect(food.closest("[role=tablist]")?.contains(document.activeElement)).toBe(true);
    expect(await seriousViolations()).toEqual([]);
  });
});
