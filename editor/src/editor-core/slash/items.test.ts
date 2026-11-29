import { describe, expect, it } from "vitest";
import { NodeSelection } from "@tiptap/pm/state";
import { createEditor, doc, p, text } from "@/test/editor";
import {
  CORE_SLASH_CATEGORIES,
  filterSlashCategories,
  insertAtomBlock,
  filterSlashItems,
  mergeSlashCategories,
  type SlashCategory,
  type SlashItem,
} from "@/editor-core/slash/items";

function item(id: string, overrides: Partial<SlashItem> = {}): SlashItem {
  return {
    id,
    type: null,
    label: id,
    description: "",
    keywords: [],
    icon: "paragraph",
    category: "media",
    command: () => {},
    ...overrides,
  };
}

const ids = (items: { id: string }[]) => items.map((entry) => entry.id);

describe("filterSlashItems", () => {
  it("returns every item in category order for an empty or blank query", () => {
    const all = ids(CORE_SLASH_CATEGORIES.flatMap((category) => category.items));
    expect(ids(filterSlashItems(CORE_SLASH_CATEGORIES, ""))).toEqual(all);
    expect(ids(filterSlashItems(CORE_SLASH_CATEGORIES, "   "))).toEqual(all);
    expect(all).toEqual([
      "paragraph",
      "heading1",
      "heading2",
      "heading3",
      "bulletList",
      "orderedList",
      "blockquote",
      "codeBlock",
      "callout",
      "toggle",
      "taskList",
      "horizontalRule",
    ]);
  });

  it("matches labels case-insensitively and trims the query", () => {
    expect(ids(filterSlashItems(CORE_SLASH_CATEGORIES, "  QUOTE "))).toEqual(["blockquote"]);
  });

  it("matches keywords", () => {
    expect(ids(filterSlashItems(CORE_SLASH_CATEGORIES, "todo"))).toEqual(["taskList"]);
    expect(ids(filterSlashItems(CORE_SLASH_CATEGORIES, "divider"))).toEqual(["horizontalRule"]);
    expect(ids(filterSlashItems(CORE_SLASH_CATEGORIES, "h2"))).toEqual(["heading2"]);
  });

  it("matches descriptions", () => {
    expect(ids(filterSlashItems(CORE_SLASH_CATEGORIES, "snippet"))).toEqual(["codeBlock"]);
  });

  it("matches ids", () => {
    const categories: SlashCategory[] = [
      { id: "media", title: "Media", items: [item("videoBlock", { label: "Video" })] },
    ];
    expect(ids(filterSlashItems(categories, "videob"))).toEqual(["videoBlock"]);
  });

  it("matches substrings across categories, keeping category order", () => {
    const categories: SlashCategory[] = [
      ...CORE_SLASH_CATEGORIES,
      { id: "media", title: "Media", items: [item("image", { label: "Image", keywords: ["list"] })] },
    ];
    expect(ids(filterSlashItems(categories, "list"))).toEqual(["bulletList", "orderedList", "taskList", "image"]);
  });

  it("returns nothing when nothing matches", () => {
    expect(filterSlashItems(CORE_SLASH_CATEGORIES, "zzz")).toEqual([]);
  });

  it("filterSlashCategories drops categories left empty", () => {
    const categories: SlashCategory[] = [
      ...CORE_SLASH_CATEGORIES,
      { id: "media", title: "Media", items: [item("image", { label: "Image" })] },
    ];
    expect(filterSlashCategories(categories, "image").map((category) => category.id)).toEqual(["media"]);
  });

  // Keywords are compared case-insensitively, like labels and descriptions.
  it("matches keywords that contain capitals", () => {
    const categories: SlashCategory[] = [
      { id: "media", title: "Media", items: [item("file", { label: "File", keywords: ["PDF"] })] },
    ];
    expect(ids(filterSlashItems(categories, "pdf"))).toEqual(["file"]);
    expect(ids(filterSlashItems(categories, "PdF"))).toEqual(["file"]);
  });

  it("ignores accents on either side", () => {
    const categories: SlashCategory[] = [
      {
        id: "basic",
        title: "Basic",
        items: [
          item("resume", { label: "Résumé", keywords: ["CV"] }),
          item("cafe", { label: "Cafe", description: "Café order", keywords: ["Crème"] }),
        ],
      },
    ];
    expect(ids(filterSlashItems(categories, "resume"))).toEqual(["resume"]);
    expect(ids(filterSlashItems(categories, "RÉSUMÉ"))).toEqual(["resume"]);
    expect(ids(filterSlashItems(categories, "creme"))).toEqual(["cafe"]);
    expect(ids(filterSlashItems(categories, "café"))).toEqual(["cafe"]);
  });
});

describe("mergeSlashCategories", () => {
  const a = item("a", { category: "media" });
  const b = item("b", { category: "media" });
  const c = item("c", { category: "advanced" });
  const d = item("d", { category: "advanced" });

  it("concatenates items of categories that share an id, in input order", () => {
    const merged = mergeSlashCategories([
      [{ id: "media", title: "Media", items: [a] }],
      [
        { id: "advanced", title: "Advanced", items: [c] },
        { id: "media", title: "Media (addon)", items: [b] },
      ],
      [{ id: "advanced", title: "Advanced", items: [d] }],
    ]);

    expect(merged.map((category) => [category.id, category.title, ids(category.items)])).toEqual([
      ["media", "Media", ["a", "b"]],
      ["advanced", "Advanced", ["c", "d"]],
    ]);
  });

  it("does not mutate its inputs", () => {
    const media: SlashCategory = { id: "media", title: "Media", items: [a] };
    const more: SlashCategory = { id: "media", title: "Media", items: [b] };
    const merged = mergeSlashCategories([[media], [more]]);

    expect(ids(media.items)).toEqual(["a"]);
    expect(ids(more.items)).toEqual(["b"]);
    expect(merged[0]).not.toBe(media);
  });

  it("keeps the core catalog intact when composed with addons", () => {
    const merged = mergeSlashCategories([CORE_SLASH_CATEGORIES, [{ id: "basic", title: "Basic", items: [a] }]]);
    expect(ids(merged[0]!.items).at(-1)).toBe("a");
    expect(CORE_SLASH_CATEGORIES[0]!.items).toHaveLength(12);
  });

  it("returns an empty list for no input", () => {
    expect(mergeSlashCategories([])).toEqual([]);
    expect(mergeSlashCategories([[], []])).toEqual([]);
  });

  it("replaces an item that shares an id and keeps its position", () => {
    const image = item("image", { label: "Image" });
    const video = item("video", { label: "Video" });
    const picture = item("image", { label: "Picture" });
    const merged = mergeSlashCategories([
      [{ id: "media", title: "Media", items: [image, video] }],
      [{ id: "media", title: "Media", items: [picture] }],
    ]);

    expect(merged[0]!.items.map((entry) => entry.label)).toEqual(["Picture", "Video"]);
    expect(merged[0]!.items[0]).toBe(picture);
  });

  it("removes an item by id", () => {
    const merged = mergeSlashCategories([
      [{ id: "media", title: "Media", items: [a, b] }],
      [{ id: "media", title: "Media", items: [], remove: ["a"] }],
    ]);

    expect(ids(merged[0]!.items)).toEqual(["b"]);
  });

  it("applies remove to the category's own items, and a later list can add the id back at the end", () => {
    const merged = mergeSlashCategories([
      [{ id: "media", title: "Media", items: [a, b], remove: ["a"] }],
      [{ id: "media", title: "Media", items: [a] }],
    ]);
    expect(ids(merged[0]!.items)).toEqual(["b", "a"]);
  });

  it("can remove core items, leaving an empty category in place", () => {
    const allBasic = ids(CORE_SLASH_CATEGORIES[0]!.items);
    const merged = mergeSlashCategories([CORE_SLASH_CATEGORIES, [{ id: "basic", title: "Basic", items: [], remove: allBasic }]]);
    expect(merged.map((category) => [category.id, category.items.length])).toEqual([["basic", 0]]);
    expect(filterSlashCategories(merged, "")).toEqual(merged);
    expect(filterSlashCategories(merged, "x")).toEqual([]);
  });

  it("accepts a category id outside the built-in set and sorts by order", () => {
    const merged = mergeSlashCategories([
      [{ id: "embeds", title: "Embeds", order: 15, items: [item("embed", { category: "embeds" })] }],
      [{ id: "media", title: "Media", order: 10, items: [a] }],
      [{ id: "notes", title: "Notes", items: [item("note", { category: "notes" })] }],
    ]);

    expect(merged.map((category) => category.id)).toEqual(["media", "embeds", "notes"]);
  });

  it("lets a later category set the order", () => {
    const merged = mergeSlashCategories([
      [
        { id: "media", title: "Media", items: [a] },
        { id: "advanced", title: "Advanced", order: 5, items: [c] },
      ],
      [{ id: "media", title: "Ignored", order: 0, items: [b] }],
    ]);

    expect(merged.map((category) => [category.id, category.title, category.order])).toEqual([
      ["media", "Media", 0],
      ["advanced", "Advanced", 5],
    ]);
  });
});

describe("insertAtomBlock", () => {
  it("selects a block inserted at the very start of the document without throwing", () => {
    const editor = createEditor(doc(p(text("/embed"))));
    try {
      expect(() => insertAtomBlock(editor, { from: 1, to: 7 }, "embedFrame", { src: null })).not.toThrow();
      const { selection } = editor.state;
      expect(selection).toBeInstanceOf(NodeSelection);
      expect((selection as NodeSelection).node.type.name).toBe("embedFrame");
      expect(selection.from).toBe(0);
    } finally {
      editor.destroy();
    }
  });
});
