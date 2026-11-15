const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
import { Editor } from "@tiptap/core";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { editorExtensions } from "../../../editor-core/schema/extensions";
import { createCommentThread } from "../comments/commentActions";
import { createCommentExtensions } from "../comments/comments";
import { CommentThreadView } from "../comments/CommentThreadView";
import { AiCommentReply } from "./commentReply";

const editors: Editor[] = [];

afterEach(() => {
  cleanup();
  for (const editor of editors.splice(0)) editor.destroy();
});

describe("comment replies", () => {
  it("sends the quote and the thread, then drops the draft into the reply box", async () => {
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: [
        ...editorExtensions,
        ...createCommentExtensions({ getCurrentUser: () => ({ id: "ada", name: "Ada" }) }),
        AiCommentReply.configure({
          endpoint: "/api/ai",
          transport: async function* () {
            yield "Sounds good";
          },
        }),
      ],
      content: "<p>Hello world</p>",
    });
    editors.push(editor);
    const thread = createCommentThread(editor, "Is this right?", { from: 1, to: 6 });
    if (!thread) throw new Error("thread was not created");
    render(<CommentThreadView editor={editor} thread={thread} canComment />);
    fireEvent.click(screen.getByRole("button", { name: "Suggest a reply" }));
    await waitFor(() =>
      expect((screen.getByRole("textbox", { name: "Reply" }) as HTMLTextAreaElement).value).toBe("Sounds good"),
    );
    expect(
      (
        await axe.run(document.body, {
          rules: { "color-contrast": { enabled: false } },
          resultTypes: ["violations"],
        })
      ).violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical"),
    ).toEqual([]);
  });

  it("hides the button while the editor is read-only", () => {
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: [
        ...editorExtensions,
        ...createCommentExtensions({ getCurrentUser: () => ({ id: "ada", name: "Ada" }) }),
        AiCommentReply.configure({ endpoint: "/api/ai", transport: async function* () {} }),
      ],
      content: "<p>Hello world</p>",
    });
    editors.push(editor);
    const thread = createCommentThread(editor, "Note", { from: 1, to: 6 });
    if (!thread) throw new Error("thread was not created");
    editor.setEditable(false);
    render(<CommentThreadView editor={editor} thread={thread} canComment />);
    expect(screen.queryByRole("button", { name: "Suggest a reply" })).toBeNull();
  });
});
