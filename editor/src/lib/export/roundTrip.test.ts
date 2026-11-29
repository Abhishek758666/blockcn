import { Editor, type JSONContent } from "@tiptap/core";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { LOCAL_EXTENSIONS } from "@/demo/EditorPage";
import { DEFAULT_EDITOR_CONTENT } from "@/editor-core/schema/demoContent";
import { loadMarkdownManager } from "@/editor-core/markdown/manager";
import { exportRegistryOf } from "./registry";
import { serializeHtmlDocument, serializeMarkdown } from "./serialize";
import { previewImport } from "./importPreview";
import { exportDocxDocument } from "./docx/exportDocx";

const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

beforeAll(async () => {
  await loadMarkdownManager();
});

/** A headless editor with the demo's full schema: every add-on the demo installs. */
function demoEditor(content: JSONContent = DEFAULT_EDITOR_CONTENT): Editor {
  const editor = new Editor({ extensions: LOCAL_EXTENSIONS, content });
  editors.push(editor);
  return editor;
}

const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });
const para = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const text = (value: string, marks?: JSONContent["marks"]): JSONContent =>
  marks ? { type: "text", text: value, marks } : { type: "text", text: value };

function markdownOf(editor: Editor): string {
  return serializeMarkdown(editor.getJSON(), [], editor);
}

function htmlOf(editor: Editor): string {
  const registry = exportRegistryOf(editor);
  return serializeHtmlDocument(editor.getJSON(), "Doc", [], editor.schema, "ltr", "en", registry?.serializers);
}

/** Top-level block types, and every text run, in document order. */
function outline(json: JSONContent): { types: string[]; text: string } {
  const runs: string[] = [];
  const walk = (node: JSONContent) => {
    if (node.text) runs.push(node.text);
    if (node.type === "inlineMath" || node.type === "blockMath") runs.push(String(node.attrs?.latex ?? ""));
    node.content?.forEach(walk);
  };
  walk(json);
  return {
    types: (json.content ?? []).map((node) => node.type ?? "").filter((type) => type !== "paragraph" || true),
    text: runs.join(" ").replace(/\s+/g, " ").trim(),
  };
}

/** Block types each format carries, so a round trip keeps them in place. */
const PORTABLE = ["heading", "bulletList", "orderedList", "taskList", "codeBlock", "blockquote", "horizontalRule", "table", "toggle"];
const MARKDOWN = [...PORTABLE, "columns", "blockMath", "embedFrame"];
const HTML = [...MARKDOWN, "callout"];

function typesIn(json: JSONContent, keep: readonly string[], rename: Record<string, string> = {}): string[] {
  return outline(json)
    .types.map((type) => rename[type] ?? type)
    .filter((type) => keep.includes(type));
}

describe("Markdown round trip of the demo document", () => {
  it("keeps every portable block and all of the text", async () => {
    const source = demoEditor();
    const markdown = markdownOf(source);
    const back = (await previewImport(demoEditor(doc(para())), { kind: "markdown", text: markdown })).doc;
    // A callout with no type is written as a quote (`> 💡 …`), by design.
    expect(typesIn(back, MARKDOWN)).toEqual(typesIn(source.getJSON(), MARKDOWN, { callout: "blockquote" }));
    const lost = missingWords(outline(source.getJSON()).text, outline(back).text);
    expect(lost).toEqual([]);
  });

  it("brings toggles, columns, math, and embeds back as themselves", async () => {
    const source = demoEditor();
    const back = (await previewImport(demoEditor(doc(para())), { kind: "markdown", text: markdownOf(source) })).doc;
    const types = new Set<string>();
    const walk = (node: JSONContent) => {
      if (node.type) types.add(node.type);
      node.content?.forEach(walk);
    };
    walk(back);
    for (const type of ["toggle", "columns", "inlineMath", "blockMath", "embedFrame"]) expect(types).toContain(type);
  });
});

describe("HTML round trip of the demo document", () => {
  it("keeps every portable block and all of the text", async () => {
    const source = demoEditor();
    const back = (await previewImport(demoEditor(doc(para())), { kind: "html", text: htmlOf(source) })).doc;
    expect(typesIn(back, HTML)).toEqual(typesIn(source.getJSON(), HTML));
    expect(missingWords(outline(source.getJSON()).text, outline(back).text)).toEqual([]);
  });
});

describe("Word round trip of the demo document", () => {
  it("writes a docx that imports with all of the text", async () => {
    const source = demoEditor();
    const registry = exportRegistryOf(source);
    const result = await exportDocxDocument(source.getJSON(), { serializers: registry?.serializers });
    expect(result.bytes.byteLength).toBeGreaterThan(1000);
    const file = new File([result.bytes.slice()], "doc.docx", { type: result.mime });
    const back = (await previewImport(demoEditor(doc(para())), { kind: "docx", file })).doc;
    const types = outline(back).types;
    for (const type of ["heading", "bulletList", "orderedList", "table"]) expect(types).toContain(type);
    // Math is written as Word equations, which the importer (mammoth) does not read back.
    const withoutMath = (json: JSONContent): JSONContent => ({
      ...json,
      content: json.content?.filter((node) => node.type !== "blockMath").map(withoutMath),
      ...(json.type === "inlineMath" ? { attrs: { latex: "" } } : {}),
    });
    const words = outline(withoutMath(source.getJSON())).text;
    expect(missingWords(words, outline(back).text)).toEqual([]);
    // Media blocks and page mentions come through as text and links.
    for (const word of ["notes.txt", "tiptap.dev", "Notes"]) expect(outline(back).text).toContain(word);
  });
});

/** Words of `before` that `after` does not contain, ignoring order of punctuation. */
function missingWords(before: string, after: string): string[] {
  const have = new Set(after.split(/[^\p{L}\p{N}]+/u).filter(Boolean));
  return [...new Set(before.split(/[^\p{L}\p{N}]+/u).filter(Boolean))].filter((word) => !have.has(word));
}

describe("Markdown details", () => {
  it("writes a toggle's title as its summary and reads it back", async () => {
    const source = demoEditor(
      doc({
        type: "toggle",
        attrs: { open: false },
        content: [para(text("Question")), para(text("Answer"))],
      }),
    );
    const markdown = markdownOf(source);
    expect(markdown).toContain("<details>\n<summary>Question</summary>\n\nAnswer\n\n</details>");
    const back = (await previewImport(demoEditor(doc(para())), { kind: "markdown", text: markdown })).doc;
    const toggle = back.content?.find((node) => node.type === "toggle");
    expect(toggle?.attrs?.open).toBe(false);
    expect(toggle?.content?.map((node) => outline({ type: "doc", content: [node] }).text)).toEqual(["Question", "Answer"]);
  });

  it("keeps a toggle's heading title as a heading of the same level", async () => {
    const source = demoEditor(
      doc({
        type: "toggle",
        attrs: { open: true },
        content: [{ type: "heading", attrs: { level: 2 }, content: [text("Section")] }, para(text("Body"))],
      }),
    );
    const markdown = markdownOf(source);
    expect(markdown).toContain('<summary data-heading="2">Section</summary>');
    const back = (await previewImport(demoEditor(doc(para())), { kind: "markdown", text: markdown })).doc;
    const toggle = back.content?.find((node) => node.type === "toggle");
    expect(toggle?.content?.[0]).toMatchObject({ type: "heading", attrs: { level: 2 } });
    expect(outline({ type: "doc", content: [toggle!.content![0]!] }).text).toBe("Section");
  });

  it("keeps subscript and superscript as inline HTML, and reads them back", async () => {
    const source = demoEditor(doc(para(text("H"), text("2", [{ type: "subscript" }]), text("O and x"), text("2", [{ type: "superscript" }]))));
    const markdown = markdownOf(source);
    expect(markdown.trim()).toBe("H<sub>2</sub>O and x<sup>2</sup>");
    const back = (await previewImport(demoEditor(doc(para())), { kind: "markdown", text: markdown })).doc;
    const marks = back.content?.[0]?.content?.flatMap((node) => node.marks?.map((mark) => mark.type) ?? []);
    expect(marks).toEqual(["subscript", "superscript"]);
  });

  it("writes an embed as a visible link that still imports as an embed", async () => {
    const url = "https://www.openstreetmap.org/export/embed.html?bbox=1%2C2&layer=mapnik";
    const source = demoEditor(doc({ type: "embedFrame", attrs: { src: url } }));
    const markdown = markdownOf(source);
    expect(markdown).toContain('<a href="https://www.openstreetmap.org/export/embed.html?bbox=1%2C2&amp;layer=mapnik">');
    const back = (await previewImport(demoEditor(doc(para())), { kind: "markdown", text: markdown })).doc;
    expect(back.content?.[0]).toEqual(expect.objectContaining({ type: "embedFrame", attrs: expect.objectContaining({ src: url }) }));
    const html = htmlOf(source);
    expect(html).toContain('data-type="embedFrame"');
    expect(html).toContain("<a ");
    const fromHtml = (await previewImport(demoEditor(doc(para())), { kind: "html", text: html })).doc;
    expect(fromHtml.content?.[0]).toEqual(expect.objectContaining({ type: "embedFrame" }));
  });
});
