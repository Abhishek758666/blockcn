import type { JSONContent } from "@tiptap/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OUTLINE_LEVELS_KEY,
  collectOutline,
  documentHasOutlineSource,
  readOutlineLevels,
  writeOutlineLevels,
  getOutlineLevels,
  subscribeOutlineLevels,
  type HeadingLevel,
} from "@/editor-core/outline/collectOutline";
import { createEditor, doc, fullSchemaExtensions, h, p, text } from "@/test/editor";
import { columnsExtensions } from "@/components/editor/addons/columns";

function pmDoc(content: JSONContent) {
  const editor = createEditor(content);
  const node = editor.state.doc;
  editor.destroy();
  return node;
}

/** `[text, depth]` pairs, the shape that drives the outline nav. */
function outline(content: JSONContent, levels: HeadingLevel[]) {
  return collectOutline(pmDoc(content), levels).map((item) => [item.text, item.depth]);
}

const pinned = (role: "section" | "item", node: JSONContent): JSONContent => ({
  ...node,
  attrs: { ...node.attrs, outline: role },
});

describe("collectOutline", () => {
  it("collects only the enabled heading levels", () => {
    const content = doc(h(1, "A"), h(2, "B"), h(3, "C"), h(4, "D"), p(text("body")));
    expect(outline(content, [1, 2])).toEqual([
      ["A", 0],
      ["B", 1],
    ]);
    expect(outline(content, [3, 4])).toEqual([
      ["C", 0],
      ["D", 1],
    ]);
    expect(outline(content, [])).toEqual([]);
  });

  it("nests under the nearest earlier smaller level and pops back out", () => {
    const content = doc(h(1, "A"), h(2, "A.1"), h(3, "A.1.a"), h(2, "A.2"), h(1, "B"), h(3, "B.x"));
    expect(outline(content, [1, 2, 3, 4])).toEqual([
      ["A", 0],
      ["A.1", 1],
      ["A.1.a", 2],
      ["A.2", 1],
      ["B", 0],
      ["B.x", 1],
    ]);
  });

  it("ignores the order and duplicates of the levels list", () => {
    const content = doc(h(1, "A"), h(2, "B"), h(1, "C"));
    expect(outline(content, [2, 1, 2])).toEqual(outline(content, [1, 2]));
  });

  it("uses each block's document position as pos and id", () => {
    const content = doc(h(1, "A"), p(text("body")), h(2, "B"));
    const items = collectOutline(pmDoc(content), [1, 2]);
    expect(items.map((item) => [item.pos, item.id])).toEqual([
      [0, "0"],
      [9, "9"],
    ]);
  });

  it("skipped levels don't create gaps in depth", () => {
    expect(outline(doc(h(1, "A"), h(4, "deep")), [1, 2, 3, 4])).toEqual([
      ["A", 0],
      ["deep", 1],
    ]);
  });

  it("returns positions as ids and falls back to Untitled for empty headings", () => {
    const items = collectOutline(pmDoc(doc(p(text("intro")), { type: "heading", attrs: { level: 1 } })), [1]);
    expect(items).toEqual([{ pos: 7, text: "Untitled", depth: 0, id: "7", untitled: true }]);
  });

  it("trims heading text", () => {
    expect(outline(doc(h(1, "  spaced  ")), [1])).toEqual([["spaced", 0]]);
  });

  it("B2: includes headings nested in columns, toggles, callouts and quotes, in document order", () => {
    const content = doc(
      h(1, "Top"),
      {
        type: "columns",
        content: [
          { type: "column", attrs: { width: 50 }, content: [h(2, "Left")] },
          { type: "column", attrs: { width: 50 }, content: [h(2, "Right")] },
        ],
      },
      { type: "toggle", content: [p(text("Summary")), h(2, "In toggle")] },
      { type: "callout", content: [h(2, "In callout")] },
      { type: "blockquote", content: [h(1, "Quoted")] },
    );
    const extensions = [...fullSchemaExtensions, ...columnsExtensions];
    const editor = createEditor(content, extensions);
    const items = collectOutline(editor.state.doc, [1, 2]);
    editor.destroy();
    expect(items.map((item) => [item.text, item.depth])).toEqual([
      ["Top", 0],
      ["Left", 1],
      ["Right", 1],
      ["In toggle", 1],
      ["In callout", 1],
      ["Quoted", 0],
    ]);
    expect(new Set(items.map((item) => item.pos)).size).toBe(items.length);
  });

  it("B2: documentHasOutlineSource sees nested headings", () => {
    expect(documentHasOutlineSource(pmDoc(doc({ type: "blockquote", content: [h(3, "x")] })))).toBe(true);
  });

  it("a pinned section acts as the top enabled level", () => {
    const content = doc(h(2, "A"), h(3, "A.1"), pinned("section", p(text("Pinned"))), h(3, "P.1"));
    expect(outline(content, [2, 3])).toEqual([
      ["A", 0],
      ["A.1", 1],
      ["Pinned", 0],
      ["P.1", 1],
    ]);
  });

  it("a pinned item hangs under the open section without becoming a parent", () => {
    const content = doc(h(1, "A"), pinned("item", p(text("note"))), h(2, "A.1"), pinned("item", p(text("deeper"))));
    expect(outline(content, [1, 2])).toEqual([
      ["A", 0],
      ["note", 1],
      ["A.1", 1],
      ["deeper", 2],
    ]);
  });

  it("a pinned item before any section sits at depth 0", () => {
    expect(outline(doc(pinned("item", p(text("lead")))), [1])).toEqual([["lead", 0]]);
  });

  it("pinned blocks show even when no heading levels are enabled", () => {
    const content = doc(h(1, "hidden"), pinned("section", p(text("S"))), pinned("item", p(text("I"))));
    expect(outline(content, [])).toEqual([
      ["S", 0],
      ["I", 1],
    ]);
  });

  it("a pinned heading uses its pin instead of its level", () => {
    const content = doc(h(1, "A"), pinned("item", h(1, "pinned h1")), h(2, "A.1"));
    expect(outline(content, [1, 2])).toEqual([
      ["A", 0],
      ["pinned h1", 1],
      ["A.1", 1],
    ]);
  });

  it("a pinned blockquote uses its text", () => {
    const content = doc(pinned("section", { type: "blockquote", content: [p(text("quote"))] }));
    expect(outline(content, [1])).toEqual([["quote", 0]]);
  });
});

describe("documentHasOutlineSource", () => {
  it("is true for any top-level heading, even if filtered out", () => {
    expect(documentHasOutlineSource(pmDoc(doc(h(4, "x"))))).toBe(true);
  });

  it("is true for a pinned block", () => {
    expect(documentHasOutlineSource(pmDoc(doc(pinned("item", p(text("x"))))))).toBe(true);
  });

  it("is false for a doc of plain blocks", () => {
    expect(documentHasOutlineSource(pmDoc(doc(p(text("x")), { type: "blockquote", content: [p(text("q"))] })))).toBe(false);
  });
});

describe("outline level preference", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it("defaults to H1 and H2", () => {
    expect(readOutlineLevels()).toEqual([1, 2]);
  });

  it("round-trips, keeping an explicit empty list", () => {
    writeOutlineLevels([2, 4]);
    expect(readOutlineLevels()).toEqual([2, 4]);
    writeOutlineLevels([]);
    expect(readOutlineLevels()).toEqual([]);
  });

  it("drops invalid levels and falls back on corrupt values", () => {
    localStorage.setItem(OUTLINE_LEVELS_KEY, JSON.stringify([1, 5, "2", 3]));
    expect(readOutlineLevels()).toEqual([1, 3]);
    localStorage.setItem(OUTLINE_LEVELS_KEY, "{not json");
    expect(readOutlineLevels()).toEqual([1, 2]);
    localStorage.setItem(OUTLINE_LEVELS_KEY, JSON.stringify({ levels: [1] }));
    expect(readOutlineLevels()).toEqual([1, 2]);
  });
});

describe("B2: shared outline level store", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it("notifies subscribers on write and keeps a stable snapshot between writes", () => {
    const seen: HeadingLevel[][] = [];
    const unsubscribe = subscribeOutlineLevels(() => seen.push(getOutlineLevels()));
    const before = getOutlineLevels();
    expect(getOutlineLevels()).toBe(before);
    writeOutlineLevels([3]);
    expect(seen).toEqual([[3]]);
    expect(getOutlineLevels()).toEqual([3]);
    unsubscribe();
    writeOutlineLevels([1]);
    expect(seen).toHaveLength(1);
  });

  it("picks up changes made in another tab (storage event)", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeOutlineLevels(listener);
    localStorage.setItem(OUTLINE_LEVELS_KEY, JSON.stringify([4]));
    window.dispatchEvent(new StorageEvent("storage", { key: OUTLINE_LEVELS_KEY }));
    expect(listener).toHaveBeenCalled();
    expect(getOutlineLevels()).toEqual([4]);
    unsubscribe();
  });
});
