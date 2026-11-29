import { Slice } from "@tiptap/pm/model";
import { afterEach, describe, expect, it } from "vitest";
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
