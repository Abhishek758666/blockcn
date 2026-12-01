// jsdom's Range has no layout APIs; ProseMirror and the popovers measure with them.
const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
Element.prototype.scrollIntoView ??= () => {};
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Editor as EditorInstance } from "@tiptap/core";
import axe from "axe-core";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@/components/editor/Editor";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { useEditor } from "@/components/editor/useEditor";
import { createMentionExtensions } from "@/components/editor/addons/mentions";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { createCommentExtensions, createMemoryCommentStore, type CommentAuthor, type CommentStore, type FetchCommentMentions } from "./comments";
import { CommentsLayer } from "./CommentsLayer";
import { CommentsSidebar } from "./CommentsSidebar";
import { bodyToDraft, draftToBody, mentionQueryAt } from "./CommentComposer";

afterEach(() => cleanup());

const PEOPLE = [
  { id: "grace", label: "Grace Hopper" },
  { id: "alan", label: "Alan Turing" },
];

function Harness({
  store,
  user,
  editable = true,
  mentions,
  onEditor,
}: {
  store: CommentStore;
  user: CommentAuthor;
  editable?: boolean;
  mentions?: FetchCommentMentions;
  onEditor: (editor: EditorInstance) => void;
}) {
  const editor = useEditor({
    extensions: [
      ...editorExtensions,
      ...(mentions
        ? []
        : createMentionExtensions({ fetchMentions: (query) => PEOPLE.filter((person) => person.label.toLowerCase().includes(query.toLowerCase())) })),
      ...createCommentExtensions({ getCurrentUser: () => user, storage: store, mentions }),
    ],
    content: "<p>Hello brave new world</p>",
    editable,
  });
  useEffect(() => {
    if (editor) onEditor(editor);
  }, [editor, onEditor]);
  return (
    <main>
      <Editor editor={editor}>
        <Editor.Frame>
          <Editor.Content />
          <FormattingToolbar />
        </Editor.Frame>
        <CommentsLayer />
        <CommentsSidebar />
      </Editor>
    </main>
  );
}

async function mount(options: { store?: CommentStore; user?: CommentAuthor; editable?: boolean; mentions?: FetchCommentMentions } = {}) {
  let editor!: EditorInstance;
  const store = options.store ?? createMemoryCommentStore();
  render(
    <Harness
      store={store}
      user={options.user ?? { id: "ada", name: "Ada" }}
      editable={options.editable}
      mentions={options.mentions}
      onEditor={(instance) => (editor = instance)}
    />,
  );
  await waitFor(() => expect(editor).toBeDefined());
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  return { editor, store };
}

async function seriousViolations(): Promise<string[]> {
  const results = await axe.run(document.body, { rules: { "color-contrast": { enabled: false } }, resultTypes: ["violations"] });
  return results.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")}`));
}

function popover() {
  const element = document.querySelector<HTMLElement>("[data-blockcn-comments]");
  if (!element) throw new Error("comments popover is not open");
  return element;
}

/** "brave" in "Hello brave new world". */
const BRAVE = { from: 7, to: 12 };

/** Tiptap focuses on the next frame; wait so that focus does not land after the popover opens. */
async function selectBrave(editor: EditorInstance) {
  act(() => {
    editor.commands.focus();
    editor.commands.setTextSelection(BRAVE);
  });
  await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
}

async function addComment(editor: EditorInstance, body: string) {
  await selectBrave(editor);
  act(() => {
    editor.commands.startComment();
  });
  const composer = await screen.findByRole("combobox", { name: "New comment" });
  fireEvent.change(composer, { target: { value: body } });
  fireEvent.click(within(popover()).getByRole("button", { name: "Comment" }));
}

// Each test mounts a full editor and runs axe; under a parallel suite that can pass the 5s default.
describe("comment UI", { timeout: 20_000 }, () => {
  it("the toolbar Comment button opens the composer, and a comment becomes a thread with a reply box", async () => {
    const { editor, store } = await mount();
    act(() => {
      editor.commands.focus();
      editor.commands.setTextSelection(BRAVE);
    });
    const button = await screen.findByRole("button", { name: "Add comment" });
    fireEvent.mouseDown(button);
    fireEvent.click(button);
    const composer = await screen.findByRole("combobox", { name: "New comment" });
    await waitFor(() => expect(document.activeElement).toBe(composer));
    expect(await seriousViolations()).toEqual([]);

    fireEvent.change(composer, { target: { value: "Is brave the word?" } });
    fireEvent.keyDown(composer, { key: "Enter", ctrlKey: true });
    await waitFor(() => expect(store.list()).toHaveLength(1));
    const thread = store.list()[0];
    expect(thread.comments[0]).toMatchObject({ body: "Is brave the word?", author: { name: "Ada" } });
    const reply = await screen.findAllByRole("combobox", { name: "Reply" });
    expect(reply.length).toBeGreaterThan(0);
    expect(editor.state.doc.firstChild!.child(1).marks.map((mark) => mark.type.name)).toContain("comment");
  });

  it("reply, resolve and reopen from the popover and the sidebar", async () => {
    const { editor, store } = await mount();
    await addComment(editor, "First");
    const popover = await waitFor(() => {
      const element = document.querySelector("[data-blockcn-comments]");
      expect(element).not.toBeNull();
      return element as HTMLElement;
    });
    fireEvent.change(within(popover).getByRole("combobox", { name: "Reply" }), { target: { value: "Second" } });
    fireEvent.click(within(popover).getByRole("button", { name: "Reply" }));
    await waitFor(() => expect(store.list()[0].comments.map((comment) => comment.body)).toEqual(["First", "Second"]));

    fireEvent.click(within(popover).getByRole("button", { name: "Resolve" }));
    await waitFor(() => expect(store.list()[0].status).toBe("resolved"));
    await waitFor(() => expect(document.querySelector("[data-blockcn-comments]")).toBeNull());
    expect(document.querySelector(".blockcn-comment")).toBeNull();

    const sidebar = screen.getByRole("complementary", { name: "Comments" });
    fireEvent.click(within(sidebar).getByRole("button", { name: "Resolved" }));
    const card = await within(sidebar).findByRole("button", { name: "Comment thread on “brave”" });
    expect(card.textContent).toContain("1 reply");
    fireEvent.click(card);
    const expanded = await within(sidebar).findByRole("region", { name: "Comment thread on “brave”" });
    fireEvent.click(within(expanded).getByRole("button", { name: "Reopen" }));
    await waitFor(() => expect(store.list()[0].status).toBe("open"));
    await waitFor(() => expect(document.querySelector(".blockcn-comment")).not.toBeNull());
    expect(await seriousViolations()).toEqual([]);
  });

  it("@ in a comment lists people from the mentions add-on and stores the pick", async () => {
    const { editor, store } = await mount();
    await selectBrave(editor);
    act(() => {
      editor.commands.startComment();
    });
    const composer = (await screen.findByRole("combobox", { name: "New comment" })) as HTMLTextAreaElement;
    fireEvent.change(composer, { target: { value: "Ask @gr", selectionStart: 7, selectionEnd: 7 } });
    const option = await screen.findByRole("option", { name: "@Grace Hopper" });
    expect(composer.getAttribute("aria-activedescendant")).toBe(option.id);
    fireEvent.keyDown(composer, { key: "Enter" });
    await waitFor(() => expect(composer.value).toBe("Ask @Grace Hopper "));
    fireEvent.click(within(popover()).getByRole("button", { name: "Comment" }));
    await waitFor(() => expect(store.list()[0]?.comments[0].body).toBe("Ask @[Grace Hopper](grace)"));
    const chip = await screen.findAllByText("@Grace Hopper");
    expect(chip[0].classList.contains("mention")).toBe(true);
  });

  it("K23 a rejected mention lookup does not reject the render", async () => {
    const { editor } = await mount({ mentions: () => Promise.reject(new Error("offline")) });
    await selectBrave(editor);
    act(() => {
      editor.commands.startComment();
    });
    const composer = (await screen.findByRole("combobox", { name: "New comment" })) as HTMLTextAreaElement;
    fireEvent.change(composer, { target: { value: "Ask @gr", selectionStart: 7, selectionEnd: 7 } });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(composer.value).toBe("Ask @gr");
  });

  it("only the author sees Edit and Delete", async () => {
    const store = createMemoryCommentStore({
      threads: [
        {
          id: "t1",
          status: "open",
          quote: "brave",
          createdAt: 1,
          comments: [{ id: "c1", author: { id: "grace", name: "Grace" }, body: "Hers", createdAt: 1, editedAt: null }],
        },
      ],
    });
    const { editor } = await mount({ store });
    act(() => {
      editor.chain().setTextSelection(BRAVE).setMark("comment", { threadId: "t1" }).run();
      editor.commands.setActiveCommentThread("t1", "keyboard");
    });
    const popover = await waitFor(() => document.querySelector("[data-blockcn-comments]") as HTMLElement);
    expect(within(popover).queryByRole("button", { name: "Edit" })).toBeNull();
    fireEvent.change(within(popover).getByRole("combobox", { name: "Reply" }), { target: { value: "Mine" } });
    fireEvent.click(within(popover).getByRole("button", { name: "Reply" }));
    const edit = await within(popover).findByRole("button", { name: "Edit" });
    fireEvent.click(edit);
    const field = within(popover).getByRole("combobox", { name: "Edit" });
    fireEvent.change(field, { target: { value: "Mine, edited" } });
    fireEvent.click(within(popover).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(store.get("t1")?.comments[1]).toMatchObject({ body: "Mine, edited", editedAt: expect.any(Number) }));
    expect(within(popover).getByText("(edited)")).toBeDefined();
  });

  it("read-only viewers can read threads in the sidebar but not reply or resolve", async () => {
    const store = createMemoryCommentStore({
      threads: [
        {
          id: "t1",
          status: "open",
          quote: "brave",
          createdAt: 1,
          comments: [{ id: "c1", author: { id: "grace", name: "Grace" }, body: "Read me", createdAt: 1, editedAt: null }],
        },
      ],
    });
    const { editor } = await mount({ store, editable: false });
    act(() => {
      editor.chain().setTextSelection(BRAVE).setMark("comment", { threadId: "t1" }).run();
    });
    const sidebar = screen.getByRole("complementary", { name: "Comments" });
    const card = await within(sidebar).findByRole("button", { name: "Comment thread on “brave”" });
    fireEvent.click(card);
    const thread = await within(sidebar).findByRole("region", { name: "Comment thread on “brave”" });
    expect(within(thread).getByText("Read me")).toBeDefined();
    expect(within(thread).queryByRole("button", { name: "Resolve" })).toBeNull();
    expect(within(thread).queryByRole("combobox")).toBeNull();
    expect(await seriousViolations()).toEqual([]);
  });
});

describe("mention drafts", () => {
  it("round-trips picked people between the draft and the stored body", () => {
    const { text, picked } = bodyToDraft("Hi @[Grace Hopper](grace), and @[Al](al)");
    expect(text).toBe("Hi @Grace Hopper, and @Al");
    expect(draftToBody(text, picked)).toBe("Hi @[Grace Hopper](grace), and @[Al](al)");
    expect(draftToBody("mail me@Al.com", picked)).toBe("mail me@Al.com");
    expect(mentionQueryAt("Ask @gr", 7)).toEqual({ start: 4, query: "gr" });
    expect(mentionQueryAt("me@gr", 5)).toBeNull();
  });
});
