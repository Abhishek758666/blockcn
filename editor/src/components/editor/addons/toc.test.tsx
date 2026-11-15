const rect = () => new DOMRect(0, 0, 1, 1);
Range.prototype.getBoundingClientRect = rect;
Range.prototype.getClientRects = () => [rect()] as unknown as DOMRectList;
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { EditorContent, useEditor } from "@tiptap/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createTocExtensions, tocExtensions } from "@/components/editor/addons/toc";
import { writeOutlineLevels } from "@/editor-core/outline/collectOutline";
import { editorExtensions } from "@/components/editor/reactExtensions";

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const content = {
  type: "doc",
  content: [
    { type: "tocBlock" },
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Intro" }] },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Detail" }] },
    { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Deep" }] },
  ],
};

function Harness() {
  const editor = useEditor({ extensions: [...editorExtensions, ...tocExtensions], content });
  return editor ? <EditorContent editor={editor} /> : null;
}

it("B1: top-level entries have no indent and each level indents 12px more", async () => {
  const view = render(<Harness />);
  await waitFor(() => expect(view.container.querySelectorAll(".toc-block li")).toHaveLength(2));
  const indents = [...view.container.querySelectorAll<HTMLElement>(".toc-block li")].map(
    (li) => li.style.marginLeft || li.style.marginInlineStart,
  );
  expect(indents).toEqual(["0px", "12px"]);
});

it("B2: changing the outline levels (as OutlineNav does) updates the TOC immediately", async () => {
  const view = render(<Harness />);
  await waitFor(() => expect(view.container.querySelectorAll(".toc-block li")).toHaveLength(2));
  act(() => writeOutlineLevels([1, 2, 3]));
  await waitFor(() => expect(view.container.querySelectorAll(".toc-block li")).toHaveLength(3));
  expect(view.container.querySelector(".toc-block")?.textContent).toContain("Deep");
});

it("toc levels stay on the configured list when the outline levels change", async () => {
  function Fixed() {
    const editor = useEditor({
      extensions: [...editorExtensions, ...createTocExtensions({ levels: [1] })],
      content,
    });
    return editor ? <EditorContent editor={editor} /> : null;
  }
  const view = render(<Fixed />);
  await waitFor(() => expect(view.container.querySelector(".toc-block")?.textContent).toContain("Intro"));
  act(() => writeOutlineLevels([1, 2, 3]));
  expect(view.container.querySelectorAll(".toc-block li")).toHaveLength(1);
  expect(view.container.querySelector(".toc-block")?.textContent).not.toContain("Detail");
});
