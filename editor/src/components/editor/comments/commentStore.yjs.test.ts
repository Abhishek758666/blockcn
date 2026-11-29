import { Editor } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createEditorExtensions } from "@/editor-core/schema/extensions";
import { createCommentExtensions, createCommentThread, createYjsCommentStore, replyToThread, resolveThread, threadRange } from "./comments";
import { commentPluginKey } from "./commentPlugin";
import type { CommentAuthor } from "./commentTypes";

/** Two docs that forward every update to each other. */
function linkedDocs() {
  const a = new Y.Doc();
  const b = new Y.Doc();
  a.on("update", (update: Uint8Array, origin: unknown) => {
    if (origin !== "remote") Y.applyUpdate(b, update, "remote");
  });
  b.on("update", (update: Uint8Array, origin: unknown) => {
    if (origin !== "remote") Y.applyUpdate(a, update, "remote");
  });
  return [a, b] as const;
}

const comment = (id: string, author: CommentAuthor, body: string, createdAt: number) => ({
  id,
  author,
  body,
  createdAt,
  editedAt: null,
});

describe("Yjs comment store", () => {
  it("shares threads between two docs", () => {
    const [docA, docB] = linkedDocs();
    const a = createYjsCommentStore(docA);
    const b = createYjsCommentStore(docB);
    let heard = 0;
    b.subscribe(() => heard++);
    a.createThread({ id: "t", status: "open", quote: "q", createdAt: 1, comments: [comment("c1", { id: "ada", name: "Ada" }, "hi", 1)] });
    expect(b.get("t")?.comments.map((item) => item.body)).toEqual(["hi"]);
    b.updateComment("t", "c1", "hello", 5);
    expect(a.get("t")?.comments[0]).toMatchObject({ body: "hello", editedAt: 5 });
    a.setStatus("t", "resolved");
    expect(b.get("t")?.status).toBe("resolved");
    expect(heard).toBeGreaterThan(0);
    b.deleteThread("t");
    expect(a.list()).toEqual([]);
  });

  it("merges replies written at the same time on both sides", () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();
    const a = createYjsCommentStore(docA);
    const b = createYjsCommentStore(docB);
    a.createThread({ id: "t", status: "open", quote: "q", createdAt: 1, comments: [] });
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));
    // Offline on both sides, then exchange.
    a.addComment("t", comment("ca", { id: "ada", name: "Ada" }, "from A", 2));
    b.addComment("t", comment("cb", { id: "grace", name: "Grace" }, "from B", 3));
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));
    Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB));
    expect(a.get("t")?.comments.map((item) => item.body)).toEqual(["from A", "from B"]);
    expect(b.list()).toEqual(a.list());
  });

  it("returns the same list until something changes", () => {
    const store = createYjsCommentStore(new Y.Doc());
    const before = store.list();
    expect(store.list()).toBe(before);
    store.createThread({ id: "t", status: "open", quote: "q", createdAt: 1, comments: [] });
    expect(store.list()).not.toBe(before);
  });
});

describe("comments with collaboration", () => {
  const editors: Editor[] = [];
  afterEach(() => {
    while (editors.length) editors.pop()?.destroy();
  });

  function collaborator(doc: Y.Doc, user: CommentAuthor) {
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: [
        ...createEditorExtensions({ history: false }),
        Collaboration.configure({ document: doc }),
        ...createCommentExtensions({ getCurrentUser: () => user }),
      ],
    });
    editors.push(editor);
    return editor;
  }

  it("uses the collaboration doc by default, so both people see the same threads and highlights", () => {
    const [docA, docB] = linkedDocs();
    const ada = collaborator(docA, { id: "ada", name: "Ada" });
    const grace = collaborator(docB, { id: "grace", name: "Grace" });
    ada.commands.setContent("<p>Shared words here</p>");
    expect(grace.state.doc.textContent).toBe("Shared words here");

    const thread = createCommentThread(ada, "Check this", { from: 8, to: 13 })!;
    expect(docB.getMap("blockcn-comments").has(thread.id)).toBe(true);
    const range = threadRange(grace.state.doc, thread.id)!;
    expect(grace.state.doc.textBetween(range.from, range.to)).toBe("words");
    const decorations = commentPluginKey.getState(grace.state)!.decorations.find();
    expect(decorations.map((deco) => grace.state.doc.textBetween(deco.from, deco.to))).toEqual(["words"]);

    replyToThread(grace, thread.id, "Looks fine");
    expect(grace.storage.comment.store!.get(thread.id)?.comments.map((item) => item.author.name)).toEqual(["Ada", "Grace"]);
    expect(ada.storage.comment.store!.get(thread.id)?.comments).toHaveLength(2);

    resolveThread(grace, thread.id);
    expect(commentPluginKey.getState(ada.state)!.decorations.find()).toEqual([]);
  });
});
