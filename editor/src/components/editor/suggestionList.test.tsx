const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { createMentionExtensions, mentionExtensions } from "@/components/editor/addons/mentions";
import { editorExtensions } from "@/components/editor/reactExtensions";

afterEach(() => cleanup());

function Harness({ onEditor }: { onEditor: (editor: Editor) => void }) {
  const editor = useEditor({ extensions: [...editorExtensions, ...mentionExtensions], content: "<p></p>" });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return editor ? <EditorContent editor={editor} /> : null;
}

async function mount() {
  let editor!: Editor;
  render(<Harness onEditor={(instance) => (editor = instance)} />);
  await waitFor(() => expect(editor).toBeDefined());
  return editor;
}

/** Types like a user, so the suggestion plugins see text input. */
function type(editor: Editor, value: string) {
  for (const char of value) {
    const { from, to } = editor.state.selection;
    const handled = editor.view.someProp("handleTextInput", (handler) =>
      handler(editor.view, from, to, char, () => editor.state.tr.insertText(char, from, to)),
    );
    if (!handled) editor.view.dispatch(editor.state.tr.insertText(char, from, to));
  }
}

function press(editor: Editor, key: string) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  act(() => {
    editor.view.dom.dispatchEvent(event);
  });
}

describe("B3: Enter in an empty suggestion popup", () => {
  it("@mention with no matches: Enter reaches the editor (new paragraph) and the popup closes", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.focus();
      type(editor, "@zzzz");
    });
    await waitFor(() => expect(document.querySelector(".suggestion-list")?.textContent).toBe("No matches"));
    press(editor, "Enter");
    expect(editor.state.doc.childCount).toBe(2);
    await waitFor(() => expect(document.querySelector(".suggestion-list")).toBeNull());
  });

  it("slash menu with no matches: Enter reaches the editor", async () => {
    const editor = await mount();
    act(() => {
      editor.commands.focus();
      type(editor, "/qqqqqq");
    });
    await waitFor(() => expect(document.body.textContent).toContain("No matching blocks"));
    press(editor, "Enter");
    expect(editor.state.doc.childCount).toBe(2);
    await waitFor(() => expect(document.body.textContent).not.toContain("No matching blocks"));
  });
});

// Launch audit L17 (round 7 B6): every suggestion update built a new items array, and the list
// reset its highlight on each one, so a collaborator typing above the "@" moved the highlight
// back to the first person and Enter mentioned the wrong one.
describe("L17: the highlighted mention survives an update with the same people", () => {
  const people = [
    { id: "ada", label: "Ada" },
    { id: "grace", label: "Grace" },
    { id: "linus", label: "Linus" },
  ];
  function PeopleHarness({ onEditor }: { onEditor: (editor: Editor) => void }) {
    const editor = useEditor({
      extensions: [...editorExtensions, ...createMentionExtensions({ fetchMentions: () => people })],
      content: "<p>Intro</p><p></p>",
    });
    useEffect(() => {
      if (editor) onEditor(editor);
    }, [editor, onEditor]);
    return editor ? <EditorContent editor={editor} /> : null;
  }

  it("a collaborator's edit before the @ keeps the highlight on the chosen person", async () => {
    let editor!: Editor;
    render(<PeopleHarness onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(editor).toBeDefined());
    const selected = () => document.querySelector('.suggestion-list [aria-selected="true"]')?.textContent;
    act(() => {
      editor.commands.focus("end");
      type(editor, "@");
    });
    await waitFor(() => expect(selected()).toContain("Ada"));
    press(editor, "ArrowDown");
    await waitFor(() => expect(selected()).toContain("Grace"));
    act(() => {
      editor.view.dispatch(editor.state.tr.insertText("!", 2).setMeta("y-sync$", { isChangeOrigin: true }));
    });
    // Let the suggestion plugin's update reach the list.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(selected()).toContain("Grace");
    press(editor, "Enter");
    expect(JSON.stringify(editor.getJSON())).toContain('"id":"grace"');
  });
});

describe("K8: Enter while mention results are loading", () => {
  it("does not insert the previous person while a new async query is still loading", async () => {
    const pending = new Map<string, (items: Array<{ id: string; label: string }>) => void>();

    function AsyncHarness({ onEditor }: { onEditor: (editor: Editor) => void }) {
      const editor = useEditor({
        extensions: [
          ...editorExtensions,
          ...createMentionExtensions({
            fetchMentions: (query) =>
              new Promise<Array<{ id: string; label: string }>>((resolve) => {
                pending.set(query, resolve);
              }),
          }),
        ],
        content: "<p></p>",
      });
      useEffect(() => {
        if (editor) onEditor(editor);
      }, [editor, onEditor]);
      return editor ? <EditorContent editor={editor} /> : null;
    }

    let editor!: Editor;
    render(<AsyncHarness onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(editor).toBeDefined());
    act(() => {
      editor.commands.focus();
      type(editor, "@");
    });
    await act(async () => {
      pending.get("")?.([{ id: "ada", label: "Ada" }]);
      await Promise.resolve();
    });
    await waitFor(() => expect(document.querySelector('.suggestion-list [aria-selected="true"]')?.textContent).toContain("Ada"));

    act(() => {
      type(editor, "gr");
    });
    expect(document.querySelector('.suggestion-list [aria-selected="true"]')?.textContent).toContain("Ada");
    press(editor, "Enter");
    expect(editor.getText()).toBe("@gr");

    await act(async () => {
      pending.get("g")?.([]);
      pending.get("gr")?.([{ id: "grace", label: "Grace" }]);
      await Promise.resolve();
    });
    await waitFor(() => expect(document.querySelector('.suggestion-list [aria-selected="true"]')?.textContent).toContain("Grace"));
    press(editor, "Enter");
    expect(JSON.stringify(editor.getJSON())).toContain('"id":"grace"');
  });
});

describe("K27: picking a mention after the query narrows", () => {
  const people = [
    { id: "ada", label: "Ada" },
    { id: "grace", label: "Grace" },
  ];
  const delays = new Map<string, number>();

  function PrefixHarness({ onEditor }: { onEditor: (editor: Editor) => void }) {
    const editor = useEditor({
      extensions: [
        ...editorExtensions,
        ...createMentionExtensions({
          fetchMentions: (query) =>
            new Promise((resolve) => {
              const found = people.filter((person) => person.label.toLowerCase().startsWith(query.toLowerCase()));
              setTimeout(() => resolve(found), delays.get(query) ?? 0);
            }),
        }),
      ],
      content: "<p></p>",
    });
    useEffect(() => {
      if (editor) onEditor(editor);
    }, [editor, onEditor]);
    return editor ? <EditorContent editor={editor} /> : null;
  }

  async function mountPrefix() {
    let editor!: Editor;
    render(<PrefixHarness onEditor={(instance) => (editor = instance)} />);
    await waitFor(() => expect(editor).toBeDefined());
    return editor;
  }

  async function typeSlowly(editor: Editor, value: string) {
    for (const char of value) {
      act(() => {
        editor.commands.focus();
        type(editor, char);
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
      });
    }
  }

  afterEach(() => delays.clear());

  it("@ada then Enter inserts Ada (the results did not change between keystrokes)", async () => {
    const editor = await mountPrefix();
    await typeSlowly(editor, "@ada");
    await waitFor(() => expect(document.querySelector(".suggestion-list")?.textContent).toBe("Ada"));
    press(editor, "Enter");
    expect(JSON.stringify(editor.getJSON())).toContain('"id":"ada"');
  });

  it("@zz shows No matches, and Enter reaches the editor", async () => {
    const editor = await mountPrefix();
    await typeSlowly(editor, "@");
    await waitFor(() => expect(document.querySelector(".suggestion-list")?.textContent).toBe("AdaGrace"));
    await typeSlowly(editor, "zz");
    await waitFor(() => expect(document.querySelector(".suggestion-list")?.textContent).toBe("No matches"));
    press(editor, "Enter");
    expect(editor.getJSON().content?.length).toBe(2);
  });

  it("a slow request the user typed past does not block Enter on the newer results", async () => {
    const editor = await mountPrefix();
    delays.set("g", 5_000);
    await typeSlowly(editor, "@gr");
    await waitFor(() => expect(document.querySelector(".suggestion-list")?.textContent).toBe("Grace"));
    press(editor, "Enter");
    expect(JSON.stringify(editor.getJSON())).toContain('"id":"grace"');
  });
});
