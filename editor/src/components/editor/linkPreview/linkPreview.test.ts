import { Slice } from "@tiptap/pm/model";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEditor, fullSchemaExtensions } from "../../../test/editor";
import { serializeHtmlBody } from "../../../lib/export/serialize";
import { createMediaExtensions } from "../mediaExtensions";
import { editorExtensions } from "../reactExtensions";
import { tableExtensions } from "../tableExtensions";
import { excalidrawExtensions } from "../excalidrawExtensions";
import { createLinkPreviewExtensions } from "./linkPreview";
import { chooseLinkPreview, dismissLinkPreview, embeddable, linkPreviewKey, linkPrompt } from "./prompt";
import { linkPreviewSerializers } from "./serialize";

const editors: ReturnType<typeof createEditor>[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function mount(extensions = [...fullSchemaExtensions, ...createLinkPreviewExtensions()]) {
  const editor = createEditor("<p></p>", extensions);
  editors.push(editor);
  return editor;
}

function paste(editor: ReturnType<typeof createEditor>, text: string) {
  const event = {
    clipboardData: { getData: (type: string) => (type === "text/plain" ? text : "") },
    preventDefault() {},
  } as ClipboardEvent;
  const plugin = linkPreviewKey.get(editor.state);
  if (!plugin?.props.handlePaste) return false;
  return plugin.props.handlePaste.call(plugin, editor.view, event, Slice.empty) === true;
}

describe("link preview paste", () => {
  it("opens the menu for a lone URL and leaves the document unchanged", () => {
    const editor = mount();
    expect(paste(editor, "https://example.com/hello")).toBe(true);
    expect(linkPrompt(editor)?.url).toBe("https://example.com/hello");
    expect(editor.getText()).toBe("");
    expect(paste(editor, "see https://example.com")).toBe(false);
  });

  it("inserts a link on Escape", () => {
    const editor = mount();
    paste(editor, "https://example.com/hello");
    dismissLinkPreview(editor);
    expect(linkPrompt(editor)).toBeNull();
    expect(editor.getHTML()).toContain('href="https://example.com/hello"');
  });

  it("does not emit an unsafe href in linkMention HTML", () => {
    const editor = mount();
    editor.commands.setContent({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "linkMention", attrs: { url: "javascript:alert(1)", title: "x", favicon: "" } }] }],
    });
    const html = editor.getHTML();
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain('data-url="javascript:alert(1)"');
  });

  it("inserts a bookmark from fetchMetadata and exports it", async () => {
    const editor = mount([
      ...fullSchemaExtensions,
      ...createLinkPreviewExtensions({
        fetchMetadata: async () => ({
          title: "Example",
          description: "A page",
          image: "https://cdn.example/cover.png",
          favicon: "javascript:alert(1)",
        }),
      }),
    ]);
    paste(editor, "https://example.com/hello");
    await chooseLinkPreview(editor, "bookmark");
    expect(editor.getJSON().content?.some((node) => node.type === "bookmark")).toBe(true);
    const html = serializeHtmlBody(editor.getJSON(), [], editor.schema, linkPreviewSerializers);
    expect(html).toContain("Example");
    expect(html).toContain("A page");
    expect(html).toContain("https://cdn.example/cover.png");
    expect(html.includes("javascript:")).toBe(false);
    editor.commands.undo();
    expect(editor.getText()).toBe("");
  });

  it("K12 times out a hanging metadata fetch and falls back to a plain link", async () => {
    vi.useFakeTimers();
    try {
      const editor = mount([
        ...fullSchemaExtensions,
        ...createLinkPreviewExtensions({
          fetchMetadata: () => new Promise(() => {}),
        }),
      ]);
      paste(editor, "https://example.com/hello");
      const choosing = chooseLinkPreview(editor, "bookmark");
      await vi.advanceTimersByTimeAsync(5000);
      await choosing;
      expect(editor.getHTML()).toContain('href="https://example.com/hello"');
      expect(editor.getJSON().content?.some((node) => node.type === "bookmark")).toBe(false);

      paste(editor, "https://example.com/next");
      dismissLinkPreview(editor);
      expect(editor.getHTML()).toContain('href="https://example.com/next"');
    } finally {
      vi.useRealTimers();
    }
  });

  it("K13 does nothing if the editor is destroyed before metadata resolves", async () => {
    let resolve!: (value: { title: string }) => void;
    const editor = mount([
      ...fullSchemaExtensions,
      ...createLinkPreviewExtensions({
        fetchMetadata: () =>
          new Promise((done) => {
            resolve = done;
          }),
      }),
    ]);
    paste(editor, "https://example.com/hello");
    const choosing = chooseLinkPreview(editor, "bookmark");
    editor.destroy();
    resolve({ title: "Example" });
    await expect(choosing).resolves.toBeUndefined();
  });

  it("K13 inserts at the pasted URL's mapped position, not the current caret", async () => {
    let resolve!: (value: { title: string }) => void;
    const editor = mount([
      ...fullSchemaExtensions,
      ...createLinkPreviewExtensions({
        fetchMetadata: () =>
          new Promise((done) => {
            resolve = done;
          }),
      }),
    ]);
    editor.commands.setContent("<p>Hello world</p>");
    editor.commands.setTextSelection(7);
    paste(editor, "https://example.com/hello");
    const choosing = chooseLinkPreview(editor, "bookmark");
    editor.commands.setTextSelection(1);
    editor.commands.insertContent("Start ");
    resolve({ title: "Example" });
    await choosing;
    const blocks = editor.getJSON().content ?? [];
    expect(blocks[0]?.type).toBe("paragraph");
    const start = blocks[0]?.content?.[0];
    expect(start && "text" in start ? start.text : undefined).toBe("Start Hello ");
    expect(blocks[1]?.type).toBe("bookmark");
    expect(blocks[2]?.type).toBe("paragraph");
    const end = blocks[2]?.content?.[0];
    expect(end && "text" in end ? end.text : undefined).toBe("world");
  });

  it("L1 an upload-style transaction does not drop the pasted URL", () => {
    const editor = mount();
    expect(paste(editor, "https://example.com/hello")).toBe(true);
    editor.view.dispatch(editor.state.tr.insertText("x", 1).setMeta("addToHistory", false));
    expect(linkPrompt(editor)?.url).toBe("https://example.com/hello");
    expect(editor.getText()).toBe("x");
    editor.commands.insertContent("y");
    expect(linkPrompt(editor)).toBeNull();
  });

  it("L17 a collaborator's edit that makes the trailing-node plugin add a paragraph keeps the prompt", () => {
    const editor = mount();
    expect(paste(editor, "https://example.com/hello")).toBe(true);
    // A rule at the end of the document: the trailing-node plugin appends a paragraph after it.
    const rule = editor.schema.nodes.horizontalRule!.create();
    editor.view.dispatch(editor.state.tr.insert(editor.state.doc.content.size, rule).setMeta("y-sync$", { isChangeOrigin: true }));
    expect(editor.state.doc.lastChild?.type.name).toBe("paragraph");
    expect(linkPrompt(editor)?.url).toBe("https://example.com/hello");
    editor.commands.insertContent("y");
    expect(linkPrompt(editor)).toBeNull();
  });

  it("offers Embed only for an allowlisted host", () => {
    const plain = mount();
    expect(embeddable(plain, "https://www.youtube.com/watch?v=1")).toBe(false);
    const allowed = mount([
      ...editorExtensions,
      ...createMediaExtensions({ embedAllowlist: ["youtube.com"] }),
      ...tableExtensions,
      ...excalidrawExtensions,
      ...createLinkPreviewExtensions(),
    ]);
    expect(embeddable(allowed, "https://www.youtube.com/watch?v=1")).toBe(true);
    expect(embeddable(allowed, "https://example.com/hello")).toBe(false);
  });
});

describe("K30: the paste position follows a collaborator's edit while the menu is open", () => {
  const remoteInsert = (editor: ReturnType<typeof createEditor>, pos: number, text: string) =>
    editor.view.dispatch(editor.state.tr.insertText(text, pos).setMeta("y-sync$", { isChangeOrigin: true }));

  it("text inserted before the caret moves where the link goes", async () => {
    const editor = mount();
    editor.commands.setContent("<p>Hello world</p>");
    editor.commands.setTextSelection(7);
    expect(paste(editor, "https://example.com/a")).toBe(true);
    remoteInsert(editor, 1, "ABC ");
    expect(linkPrompt(editor)?.url).toBe("https://example.com/a");
    await chooseLinkPreview(editor, "link");
    expect(editor.getText()).toBe("ABC Hello https://example.com/aworld");
  });

  it("text inserted exactly at the caret keeps the range a caret, after that text", async () => {
    const editor = mount();
    editor.commands.setContent("<p>Hello world</p>");
    editor.commands.setTextSelection(7);
    expect(paste(editor, "https://example.com/a")).toBe(true);
    remoteInsert(editor, 7, "Z");
    const prompt = linkPrompt(editor);
    expect(prompt && prompt.to >= prompt.from).toBe(true);
    await chooseLinkPreview(editor, "link");
    expect(editor.getText()).toBe("Hello Zhttps://example.com/aworld");
  });
});
