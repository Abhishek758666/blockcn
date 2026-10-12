import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { createEditor, doc, p, text } from "@/test/editor";

let editor: Editor | undefined;
afterEach(() => editor?.destroy());

const link = (href: string) => p(text("click", [{ type: "link", attrs: { href } }]));
const hrefs = (e: Editor) => {
  const out: unknown[] = [];
  e.state.doc.descendants((node) => {
    for (const mark of node.marks) if (mark.type.name === "link") out.push(mark.attrs.href);
  });
  return out;
};
const srcs = (e: Editor) => (e.getJSON().content ?? []).map((node: JSONContent) => node.attrs?.src);

describe("UrlSafety", () => {
  it("S6: a remote replacement sanitizes the changed span", () => {
    editor = createEditor(doc(p(text("keep")), p(text("edit"))));
    let pos = 0;
    editor.state.doc.descendants((node, position) => {
      if (node.isText && node.text === "edit") pos = position;
    });
    const link = editor.schema.marks.link.create({ href: "javascript:alert(1)" });
    editor.view.dispatch(editor.state.tr.addMark(pos, pos + 4, link).setMeta("y-sync$", { isChangeOrigin: true }));
    expect(hrefs(editor)).toEqual([]);
  });

  it("strips unsafe hrefs and srcs that arrive through setContent", () => {
    editor = createEditor(doc(p(text("start"))));
    editor.commands.setContent(
      doc(
        link("javascript:alert(1)"),
        link(" JaVaScript:alert(1)"),
        link("https://ok.test"),
        { type: "image", attrs: { src: "javascript:alert(1)" } },
        { type: "linkBlock", attrs: { src: "vbscript:x" } },
        { type: "fileBlock", attrs: { src: "data:text/html,<b>x</b>" } },
        { type: "videoBlock", attrs: { src: "https://x.test/a.mp4" } },
      ),
    );
    expect(hrefs(editor)).toEqual(["https://ok.test"]);
    expect(editor.state.doc.textContent).toContain("clickclickclick");
    expect(srcs(editor).slice(3, 7)).toEqual([null, null, null, "https://x.test/a.mp4"]);
    expect(editor.getHTML()).not.toMatch(/script:/i);
  });

  it("sanitizes the initial content too", async () => {
    editor = createEditor(doc(link("javascript:alert(1)"), { type: "image", attrs: { src: "javascript:x" } }));
    // Tiptap emits `create` on the next tick.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(hrefs(editor)).toEqual([]);
    expect(srcs(editor)[1]).toBeNull();
  });

  it("does not add an undo step", () => {
    editor = createEditor(doc(p(text("start"))));
    editor.commands.setContent(doc(link("javascript:alert(1)")));
    editor.commands.undo();
    expect(editor.state.doc.textContent).toBe("start");
    expect(hrefs(editor)).toEqual([]);
  });

  it("sanitizes remote (y-sync) content while the editor is locked", () => {
    editor = createEditor(doc(p(text("start"))));
    editor.commands.lockEditor("ai");
    const { schema } = editor.state;
    const mark = schema.marks.link.create({ href: "javascript:alert(1)" });
    editor.view.dispatch(
      editor.state.tr.insert(1, schema.text("evil", [mark])).setMeta("y-sync$", { isChangeOrigin: true }),
    );
    expect(editor.state.doc.textContent).toBe("evilstart");
    expect(hrefs(editor)).toEqual([]);
  });

  it("keeps blob: srcs by default (local object-URL uploads)", () => {
    editor = createEditor(doc({ type: "image", attrs: { src: "blob:http://localhost/abc" } }));
    expect(srcs(editor)[0]).toBe("blob:http://localhost/abc");
  });
});
