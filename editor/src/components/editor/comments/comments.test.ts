import { Editor, type JSONContent } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { afterEach, describe, expect, it, vi } from "vitest";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { loadMarkdownManager } from "@/editor-core/markdown/manager";
import { serializeHtmlBody, serializeMarkdown } from "@/lib/export/serialize";
import { prepareExportDoc } from "@/lib/export/registry";
import { doc, p, text } from "@/test/editor";
import {
  createCommentExtensions,
  createCommentThread,
  createMemoryCommentStore,
  deleteComment,
  deleteThread,
  editComment,
  reopenThread,
  replyToThread,
  resolveThread,
  threadIdsInDoc,
  threadRange,
  type CommentAuthor,
  type CommentsOptions,
  type CommentStore,
} from "./comments";
import { commentPluginKey } from "./commentPlugin";

const ada: CommentAuthor = { id: "ada", name: "Ada" };
const grace: CommentAuthor = { id: "grace", name: "Grace" };

const editors: Editor[] = [];
afterEach(() => {
  while (editors.length) editors.pop()?.destroy();
});

function setup(content: JSONContent = doc(p(text("Hello brave new world"))), options: Partial<CommentsOptions> = {}) {
  let user: CommentAuthor | null = ada;
  const store = createMemoryCommentStore();
  const editor = new Editor({
    extensions: [...editorExtensions, ...createCommentExtensions({ getCurrentUser: () => user, storage: store, ...options })],
    content,
    element: document.createElement("div"),
  });
  editors.push(editor);
  return { editor, store, as: (next: CommentAuthor | null) => (user = next) };
}

/** Positions of `needle` in the first paragraph (paragraph content starts at 1). */
function find(editor: Editor, needle: string) {
  const from = editor.state.doc.textContent.indexOf(needle) + 1;
  return { from, to: from + needle.length };
}

function anchoredText(editor: Editor, threadId: string) {
  const range = threadRange(editor.state.doc, threadId);
  return range ? editor.state.doc.textBetween(range.from, range.to) : null;
}

function select(editor: Editor, from: number, to = from) {
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, from, to)));
}

function highlighted(editor: Editor) {
  const set = commentPluginKey.getState(editor.state)?.decorations;
  return (set?.find() ?? []).filter((deco) => !deco.spec.pending).map((deco) => editor.state.doc.textBetween(deco.from, deco.to));
}

describe("comment anchors", () => {
  it("anchors a thread on the selection with its first comment", () => {
    const { editor, store } = setup();
    const onCreate = vi.fn();
    editor.storage.comment.options!.onCreate = onCreate;
    const thread = createCommentThread(editor, "  Nice word  ", find(editor, "brave"))!;
    expect(thread.quote).toBe("brave");
    expect(store.get(thread.id)?.comments.map((comment) => [comment.author.id, comment.body])).toEqual([["ada", "Nice word"]]);
    expect(anchoredText(editor, thread.id)).toBe("brave");
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ id: thread.id }), editor);
    expect(commentPluginKey.getState(editor.state)?.activeThreadId).toBe(thread.id);
    expect(highlighted(editor)).toEqual(["brave"]);
  });

  it("does not grow when typing at either edge, and grows when typing inside", () => {
    const { editor } = setup();
    const { id } = createCommentThread(editor, "x", find(editor, "brave"))!;
    const range = threadRange(editor.state.doc, id)!;
    editor.commands.insertContentAt(range.to, "!");
    editor.commands.insertContentAt(range.from, "¡");
    expect(anchoredText(editor, id)).toBe("brave");
    const inside = threadRange(editor.state.doc, id)!.from + 2;
    editor.commands.insertContentAt(inside, "-");
    expect(anchoredText(editor, id)).toBe("br-ave");
    expect(editor.state.doc.textContent).toBe("Hello ¡br-ave! new world");
  });

  it("survives splitting and merging the paragraph", () => {
    const { editor } = setup();
    const { id } = createCommentThread(editor, "x", find(editor, "brave new"))!;
    select(editor, find(editor, "new").from - 1);
    editor.commands.splitBlock();
    expect(editor.state.doc.childCount).toBe(2);
    expect(threadIdsInDoc(editor.state.doc)).toEqual([id]);
    expect(editor.state.doc.child(0).textContent).toBe("Hello brave");
    // Both halves still carry the thread.
    expect(highlighted(editor)).toEqual(["brave", " new"]);
    editor.commands.joinBackward();
    select(editor, editor.state.doc.child(0).content.size + 1);
    editor.commands.joinBackward();
    expect(editor.state.doc.childCount).toBe(1);
    expect(anchoredText(editor, id)).toBe("brave new");
  });

  it("comes back when deleting its text is undone, and adding it is not an undo step", () => {
    const { editor } = setup();
    const { id } = createCommentThread(editor, "x", find(editor, "brave"))!;
    expect(editor.can().undo()).toBe(false);
    const range = threadRange(editor.state.doc, id)!;
    editor.commands.deleteRange({ from: range.from - 1, to: range.to });
    expect(threadRange(editor.state.doc, id)).toBeNull();
    editor.commands.undo();
    expect(anchoredText(editor, id)).toBe("brave");
    expect(highlighted(editor)).toEqual(["brave"]);
  });

  it("lets threads overlap", () => {
    const { editor } = setup();
    const first = createCommentThread(editor, "a", find(editor, "brave new"))!;
    const second = createCommentThread(editor, "b", find(editor, "new world"))!;
    expect(anchoredText(editor, first.id)).toBe("brave new");
    expect(anchoredText(editor, second.id)).toBe("new world");
    expect(threadIdsInDoc(editor.state.doc)).toEqual([first.id, second.id]);
  });

  it("cannot anchor inside a code block", () => {
    const { editor, store } = setup(doc({ type: "codeBlock", content: [text("let a = 1")] }));
    expect(createCommentThread(editor, "x", { from: 1, to: 4 })).toBeNull();
    expect(store.list()).toEqual([]);
    select(editor, 1, 4);
    expect(editor.can().startComment()).toBe(false);
  });
});

/** jsdom has no ClipboardEvent; the paste logic only needs an event to hand to handlePaste. */
function paste(editor: Editor, html: string) {
  editor.view.pasteHTML(html, new Event("paste") as ClipboardEvent);
}

describe("pasting commented text", () => {
  it("drops the thread from a pasted copy while the original is still there", () => {
    const { editor } = setup();
    const { id } = createCommentThread(editor, "x", find(editor, "brave"))!;
    select(editor, editor.state.doc.content.size - 1);
    paste(editor, `<p><span data-comment-thread="${id}">copied</span></p>`);
    expect(editor.state.doc.textContent).toContain("copied");
    expect(anchoredText(editor, id)).toBe("brave");
  });

  it("keeps the thread when the original was cut", () => {
    const { editor } = setup();
    const { id } = createCommentThread(editor, "x", find(editor, "brave"))!;
    const range = threadRange(editor.state.doc, id)!;
    editor.commands.deleteRange(range);
    select(editor, editor.state.doc.content.size - 1);
    paste(editor, `<p><span data-comment-thread="${id}">brave</span></p>`);
    expect(anchoredText(editor, id)).toBe("brave");
  });

  it("drops threads this editor does not know", () => {
    const { editor } = setup();
    paste(editor, `<p><span data-comment-thread="elsewhere">foreign</span></p>`);
    expect(editor.state.doc.textContent).toContain("foreign");
    expect(threadIdsInDoc(editor.state.doc)).toEqual([]);
  });
});

describe("threads", () => {
  it("replies, edits and deletes only the author's own comments", () => {
    const { editor, store, as } = setup();
    const { id } = createCommentThread(editor, "first", find(editor, "brave"))!;
    as(grace);
    const reply = replyToThread(editor, id, "Thanks @[Ada](ada)")!;
    const first = store.get(id)!.comments[0];
    expect(editComment(editor, id, first.id, "hijack")).toBe(false);
    expect(deleteComment(editor, id, first.id)).toBe(false);
    expect(editComment(editor, id, reply.id, "Thanks!")).toBe(true);
    expect(store.get(id)!.comments[1]).toMatchObject({ body: "Thanks!", editedAt: expect.any(Number) });
    expect(deleteComment(editor, id, reply.id)).toBe(true);
    expect(store.get(id)!.comments).toHaveLength(1);
    expect(replyToThread(editor, id, "   ")).toBeNull();
  });

  it("deleting the last comment deletes the thread and its highlight", () => {
    const { editor, store } = setup();
    const { id } = createCommentThread(editor, "only", find(editor, "brave"))!;
    expect(deleteComment(editor, id, store.get(id)!.comments[0].id)).toBe(true);
    expect(store.get(id)).toBeUndefined();
    expect(threadIdsInDoc(editor.state.doc)).toEqual([]);
    expect(editor.state.doc.textContent).toBe("Hello brave new world");
  });

  it("resolve hides the highlight and reopen brings it back", () => {
    const { editor, store } = setup();
    const onResolve = vi.fn();
    editor.storage.comment.options!.onResolve = onResolve;
    const { id } = createCommentThread(editor, "x", find(editor, "brave"))!;
    expect(resolveThread(editor, id)).toBe(true);
    expect(store.get(id)?.status).toBe("resolved");
    expect(onResolve).toHaveBeenCalledWith(expect.objectContaining({ status: "resolved" }), editor);
    expect(highlighted(editor)).toEqual([]);
    expect(commentPluginKey.getState(editor.state)?.activeThreadId).toBeNull();
    // The anchor stays so the thread can come back.
    expect(anchoredText(editor, id)).toBe("brave");
    expect(reopenThread(editor, id)).toBe(true);
    expect(highlighted(editor)).toEqual(["brave"]);
  });

  it("read-only editors can view but not comment unless canComment allows it", () => {
    const viewer = setup(undefined);
    const { id } = createCommentThread(viewer.editor, "x", find(viewer.editor, "brave"))!;
    viewer.editor.setEditable(false);
    expect(replyToThread(viewer.editor, id, "no")).toBeNull();
    expect(resolveThread(viewer.editor, id)).toBe(false);
    expect(createCommentThread(viewer.editor, "no", find(viewer.editor, "world"))).toBeNull();

    const commenter = setup(undefined, { canComment: true });
    commenter.editor.setEditable(false);
    expect(createCommentThread(commenter.editor, "yes", find(commenter.editor, "world"))).not.toBeNull();
  });

  it("nobody signed in means nobody comments", () => {
    const { editor, as } = setup();
    as(null);
    expect(createCommentThread(editor, "x", find(editor, "brave"))).toBeNull();
  });

  it("startComment opens the composer for a selection and the thread under the caret", () => {
    const { editor } = setup();
    const word = find(editor, "brave");
    select(editor, word.from, word.to);
    expect(editor.commands.startComment()).toBe(true);
    expect(commentPluginKey.getState(editor.state)?.composing).toEqual(word);
    editor.commands.cancelComment();
    expect(commentPluginKey.getState(editor.state)?.composing).toBeNull();
    const { id } = createCommentThread(editor, "x", word)!;
    editor.commands.setActiveCommentThread(null);
    select(editor, word.from + 1);
    expect(editor.commands.startComment()).toBe(true);
    expect(commentPluginKey.getState(editor.state)).toMatchObject({ activeThreadId: id, activeSource: "keyboard" });
    select(editor, 1);
    expect(editor.commands.startComment()).toBe(false);
  });

  it("deleteThread removes the anchor and the thread", () => {
    const { editor, store } = setup();
    const { id } = createCommentThread(editor, "x", find(editor, "brave"))!;
    expect(deleteThread(editor, id)).toBe(true);
    expect(store.list()).toEqual([]);
    expect(threadIdsInDoc(editor.state.doc)).toEqual([]);
  });
});

describe("export", () => {
  it("drops comments from HTML and Markdown by default", async () => {
    const { editor } = setup();
    createCommentThread(editor, "secret note", find(editor, "brave"));
    const prepared = prepareExportDoc(editor, editor.getJSON());
    expect(JSON.stringify(prepared)).not.toContain("comment");
    expect(serializeHtmlBody(editor.getJSON(), [], editor.schema)).not.toContain("data-comment-thread");
    await loadMarkdownManager();
    expect(serializeMarkdown(editor.getJSON(), [], editor).trim()).toBe("Hello brave new world");
    expect(serializeMarkdown(prepared, [], editor).trim()).toBe("Hello brave new world");
  });

  it("numbers threads as footnotes when exportAs is footnotes", async () => {
    const { editor, as } = setup(undefined, { exportAs: "footnotes" });
    const first = createCommentThread(editor, "Why @[Grace](grace)?", find(editor, "brave"))!;
    as(grace);
    replyToThread(editor, first.id, "Because.");
    const second = createCommentThread(editor, "Nice", find(editor, "world"))!;
    const resolved = createCommentThread(editor, "Old", find(editor, "Hello"))!;
    resolveThread(editor, resolved.id);
    const prepared = prepareExportDoc(editor, editor.getJSON());
    const html = serializeHtmlBody(prepared, [], editor.schema);
    expect(html).toContain("brave[1]");
    expect(html).toContain("world[2]");
    expect(html).not.toContain("Hello[");
    await loadMarkdownManager();
    const markdown = serializeMarkdown(prepared, [], editor);
    expect(markdown).toContain("brave\\[1\\] new world\\[2\\]");
    expect(markdown).toContain("## Comments");
    expect(markdown).toContain("1. *“brave”*");
    expect(markdown).toContain("1. *“brave”*\n   - **Ada:** Why @Grace?\n   - **Grace:** Because.");
    expect(markdown).toContain("**Grace:** Because.");
    expect(markdown).toContain("**Grace:** Nice");
    expect(second.id).not.toBe(first.id);
  });
});

describe("stores", () => {
  it("the memory store reports every change", () => {
    const onChange = vi.fn();
    const store: CommentStore = createMemoryCommentStore({ onChange });
    const listener = vi.fn();
    store.subscribe(listener);
    store.createThread({ id: "t", status: "open", quote: "q", createdAt: 1, comments: [] });
    const before = store.list();
    store.addComment("t", { id: "c", author: ada, body: "hi", createdAt: 2, editedAt: null });
    expect(store.list()).not.toBe(before);
    expect(store.list()).toBe(store.list());
    store.setStatus("t", "resolved");
    store.deleteThread("t");
    expect(onChange).toHaveBeenCalledTimes(4);
    expect(listener).toHaveBeenCalledTimes(4);
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
});

// Audit 2026-11-15 (FIX_PROGRESS "Round 7 audit", C2).
describe("audit 2026-11-15: comment threads", () => {
  it("C2 undo after deleting an unanchored thread does not bring back an orphan mark", () => {
    const { editor, store } = setup();
    const { id } = createCommentThread(editor, "x", find(editor, "brave"))!;
    const range = find(editor, "brave ");
    editor.chain().setTextSelection(range).deleteSelection().run();
    expect(threadIdsInDoc(editor.state.doc)).not.toContain(id);
    expect(deleteThread(editor, id)).toBe(true);
    editor.commands.undo();
    for (const threadId of threadIdsInDoc(editor.state.doc)) expect(store.get(threadId)).toBeDefined();
  });
});

// Audit 2026-11-15 round 2 (FIX_PROGRESS "Round 8 audit", R4). Fixed; kept as regression tests.
describe("audit round 2: comment anchors (known bugs)", () => {
  it("R4 undo keeps anchors of threads the store has not loaded yet", () => {
    const { editor } = setup(doc(p(text("Hello", [{ type: "comment", attrs: { threadId: "remote-1" } }]), text(" world"))));
    expect(threadIdsInDoc(editor.state.doc)).toEqual(["remote-1"]);
    editor.commands.insertContentAt(editor.state.doc.content.size - 1, "!");
    editor.commands.undo();
    expect(threadIdsInDoc(editor.state.doc)).toEqual(["remote-1"]);
  });
});
