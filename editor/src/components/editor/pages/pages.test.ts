import type { Editor, JSONContent } from "@tiptap/core";
import { afterEach, expect, it, vi } from "vitest";
import { isLocalDocChange } from "../../../editor-core/changeMeta";
import { createEditorExtensions } from "../../../editor-core/schema/extensions";
import { renderDocument } from "../../../lib/export/serialize";
import { createEditor } from "../../../test/editor";
import { PAGE_SLASH_CATEGORY, applyPageChoice, createPageExtensions, pageChoices } from "./pages";
import { pageSerializers } from "./serialize";

const welcome = { id: "welcome", title: "Welcome", icon: "📄" };

function editorWith(
  fetchPages: (query: string) => typeof welcome[] | Promise<(typeof welcome)[]>,
  extra?: {
    createPage?: (title: string) => typeof welcome | Promise<typeof welcome>;
    fetchPagesById?: (ids: readonly string[]) => typeof welcome[] | Promise<(typeof welcome)[]>;
  },
) {
  return createEditor("<p></p>", [
    ...createEditorExtensions(),
    ...createPageExtensions({ fetchPages, createPage: extra?.createPage, fetchPagesById: extra?.fetchPagesById }),
  ]);
}

function titles(editor: Editor): string[] {
  const found: string[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name === "pageMention" || node.type.name === "pageLink") found.push(String(node.attrs.title));
  });
  return found;
}

afterEach(() => {
  document.body.innerHTML = "";
});

it("offers pages for a query and a create row when the title is new", async () => {
  const pages = await pageChoices("wel", { fetchPages: () => [welcome] });
  expect(pages.map((page) => page.title)).toEqual(["Welcome"]);
  const created = await pageChoices("Brand new", {
    fetchPages: () => [],
    createPage: (title) => ({ id: "new", title }),
  });
  expect(created[0]?.create).toBe(true);
  expect(created[0]?.title).toBe("Brand new");
});

it("inserts a mention from [[ and calls createPage for a new title", async () => {
  const created = vi.fn(async (title: string) => ({ id: "made", title, icon: "📝" }));
  const editor = editorWith(() => [welcome], { createPage: created });
  editor.commands.insertContent("[[Wel");
  const range = { from: 1, to: editor.state.selection.from };
  expect(await applyPageChoice(editor, range, welcome)).toBe(true);
  expect(editor.getJSON().content?.[0]?.content?.[0]).toMatchObject({
    type: "pageMention",
    attrs: { id: "welcome", title: "Welcome" },
  });

  editor.commands.setContent("<p></p>");
  editor.commands.insertContent("[[Brand");
  const next = { from: 1, to: editor.state.selection.from };
  expect(await applyPageChoice(editor, next, { id: "create:Brand", title: "Brand", create: true })).toBe(true);
  expect(created).toHaveBeenCalledWith("Brand");
  expect(titles(editor)).toEqual(["Brand"]);
});

it("the slash item opens [[ as a page block", async () => {
  const editor = editorWith(() => [welcome]);
  PAGE_SLASH_CATEGORY.items[0]?.command(editor, { from: 1, to: 1 });
  expect(editor.getText()).toContain("[[");
  const range = { from: 1, to: editor.state.selection.from };
  expect(await applyPageChoice(editor, range, welcome)).toBe(true);
  expect(editor.state.doc.firstChild?.type.name).toBe("pageLink");
  expect(editor.state.doc.firstChild?.attrs.title).toBe("Welcome");
});

it("refreshes a cached title on load and keeps a missing page's title", async () => {
  let pages = [{ id: "welcome", title: "Welcome guide", icon: "★" }];
  const editor = editorWith(() => pages);
  editor.commands.setContent({
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "pageMention", attrs: { id: "welcome", title: "Welcome", icon: "" } }] },
      { type: "paragraph", content: [{ type: "pageMention", attrs: { id: "gone", title: "Gone", icon: "" } }] },
    ],
  } satisfies JSONContent);
  const { refreshPageAttrs } = await import("./refresh");
  await refreshPageAttrs(editor);
  const nodes: { id: string; title: string; missing: boolean }[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name !== "pageMention") return;
    nodes.push({ id: String(node.attrs.id), title: String(node.attrs.title), missing: Boolean(node.attrs.missing) });
  });
  expect(nodes).toEqual([
    { id: "welcome", title: "Welcome guide", missing: false },
    { id: "gone", title: "Gone", missing: true },
  ]);

  pages = [];
  const offline = editorWith(() => Promise.reject(new Error("offline")));
  offline.commands.setContent({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "pageMention", attrs: { id: "welcome", title: "Welcome", icon: "" } }] }],
  });
  await refreshPageAttrs(offline);
  expect(titles(offline)).toEqual(["Welcome"]);
  expect(offline.state.doc.firstChild?.firstChild?.attrs.missing).toBe(false);
});

it("renders the cached title and a missing page without a route", () => {
  const html = renderDocument(
    {
      type: "doc",
      content: [
        { type: "pageLink", attrs: { id: "welcome", title: "Welcome", icon: "📄", missing: false } },
        {
          type: "paragraph",
          content: [{ type: "pageMention", attrs: { id: "gone", title: "Gone", icon: "javascript:alert(1)", missing: true } }],
        },
      ],
    },
    { addons: [{ serializers: pageSerializers }] },
  );
  expect(html).toContain('data-page-link=""');
  expect(html).toContain('data-page-id="welcome"');
  expect(html).toContain("Welcome");
  expect(html).toContain('data-missing=""');
  expect(html).toContain("Gone");
  expect(html).not.toContain("javascript:");
});

it("activates the page list when [[ is typed", () => {
  const editor = editorWith((query) => (query.toLowerCase().includes("wel") ? [welcome] : []));
  editor.commands.insertContent("[[Wel");
  const plugin = editor.state.plugins.find((item) => {
    const key = item.spec.key as { key?: string } | undefined;
    return key?.key?.includes("pageSuggestion");
  });
  const state = plugin?.getState(editor.state) as { active?: boolean; query?: string } | undefined;
  expect(state?.active).toBe(true);
  expect(state?.query).toBe("Wel");
  editor.destroy();
});

// Audit 2026-11-15 round 2 (FIX_PROGRESS "Round 8 audit", P1). Fixed; kept as regression tests.
it("P1 refresh finds a renamed page by id, not by its cached title", async () => {
  const pages = [{ id: "p1", title: "Plan 2027", icon: "" }];
  const editor = editorWith(
    (query) => pages.filter((page) => page.title.toLowerCase().includes(query.toLowerCase())),
    { fetchPagesById: (ids) => pages.filter((page) => ids.includes(page.id)) },
  );
  editor.commands.setContent({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "pageMention", attrs: { id: "p1", title: "Roadmap", icon: "" } }] }],
  } satisfies JSONContent);
  const { refreshPageAttrs } = await import("./refresh");
  await refreshPageAttrs(editor);
  const mention = editor.state.doc.firstChild?.firstChild;
  expect(mention?.attrs.missing).toBe(false);
  expect(mention?.attrs.title).toBe("Plan 2027");
  editor.destroy();
});

it("L17 a failing fetchPagesById falls back to the title search", async () => {
  const editor = editorWith(() => [{ id: "p1", title: "Roadmap 2027", icon: "" }], {
    fetchPagesById: () => {
      throw new Error("offline");
    },
  });
  editor.commands.setContent({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "pageMention", attrs: { id: "p1", title: "Roadmap", icon: "" } }] }],
  } satisfies JSONContent);
  const { refreshPageAttrs } = await import("./refresh");
  await refreshPageAttrs(editor);
  const mention = editor.state.doc.firstChild?.firstChild;
  expect(mention?.attrs.missing).toBe(false);
  expect(mention?.attrs.title).toBe("Roadmap 2027");
  editor.destroy();
});

it("K17 a read-only editor does not refresh titles, and an editable refresh is not a document edit", async () => {
  const editor = editorWith(() => [{ id: "welcome", title: "Welcome guide", icon: "★" }]);
  const content = {
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "pageMention", attrs: { id: "welcome", title: "Welcome", icon: "" } }] }],
  } satisfies JSONContent;
  editor.commands.setContent(content);
  editor.setEditable(false);
  const { refreshPageAttrs } = await import("./refresh");
  await refreshPageAttrs(editor);
  expect(titles(editor)).toEqual(["Welcome"]);

  editor.setEditable(true);
  const edits: boolean[] = [];
  editor.on("transaction", ({ transaction, appendedTransactions }) => {
    if (transaction.getMeta("pagesRefresh")) edits.push(isLocalDocChange(transaction, appendedTransactions));
  });
  await refreshPageAttrs(editor);
  expect(titles(editor)).toEqual(["Welcome guide"]);
  expect(edits).toEqual([false]);
  editor.destroy();
});

it("K18 a failed by-id lookup does not mark a renamed page missing", async () => {
  const pages = [{ id: "p1", title: "Plan 2027", icon: "" }];
  const editor = editorWith(
    () => pages.slice(0, 0),
    {
      fetchPagesById: () => {
        throw new Error("offline");
      },
    },
  );
  editor.commands.setContent({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "pageMention", attrs: { id: "p1", title: "Roadmap", icon: "" } }] }],
  } satisfies JSONContent);
  const { refreshPageAttrs } = await import("./refresh");
  await refreshPageAttrs(editor);
  const mention = editor.state.doc.firstChild?.firstChild;
  expect(mention?.attrs.missing).toBe(false);
  expect(mention?.attrs.title).toBe("Roadmap");

  const gone = editorWith(() => [], { fetchPagesById: () => [] });
  gone.commands.setContent({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "pageMention", attrs: { id: "p1", title: "Roadmap", icon: "" } }] }],
  } satisfies JSONContent);
  await refreshPageAttrs(gone);
  expect(gone.state.doc.firstChild?.firstChild?.attrs.missing).toBe(true);
  editor.destroy();
  gone.destroy();
});

it("K21 typing before [[ while createPage is pending still inserts the page", async () => {
  let release: (page: typeof welcome) => void = () => {};
  const created = vi.fn(
    () =>
      new Promise<typeof welcome>((resolve) => {
        release = resolve;
      }),
  );
  const editor = editorWith(() => [], { createPage: created });
  editor.commands.insertContent("[[Brand");
  const range = { from: 1, to: editor.state.selection.from };
  const pending = applyPageChoice(editor, range, { id: "create:Brand", title: "Brand", create: true });
  editor.commands.insertContentAt(1, "Note ");
  release({ id: "made", title: "Brand", icon: "📝" });
  expect(await pending).toBe(true);
  expect(created).toHaveBeenCalledWith("Brand");
  expect(editor.getText()).toContain("Note");
  expect(titles(editor)).toEqual(["Brand"]);
  expect(editor.getText().startsWith("[[")).toBe(false);
  editor.destroy();
});

it("P2 dismissing the page popup clears the slash item's block flag", () => {
  const editor = editorWith(() => [welcome]);
  PAGE_SLASH_CATEGORY.items[0]?.command(editor, { from: 1, to: 1 });
  expect(editor.storage.pages.asBlock).toBe(true);
  editor.commands.setContent("<p></p>");
  expect(editor.storage.pages.asBlock).toBe(false);
  editor.destroy();
});
