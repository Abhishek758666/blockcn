import { inflateRawSync } from "node:zlib";
import { Paragraph, TextRun } from "docx";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEditor, doc, h, p, text } from "../../../test/editor";
import { serializeHtmlDocument } from "../serialize";
import { exportDocxDocument } from "./exportDocx";
import { importDocxFile, markUnknownHtml } from "./importDocx";
import { printHtmlDocument } from "./printDocument";

const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const editors: ReturnType<typeof createEditor>[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function zipText(data: Uint8Array, name: string): string {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let eocd = -1;
  for (let i = data.length - 22; i >= 0; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not a zip");
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  for (let n = 0; n < count; n += 1) {
    if (view.getUint32(offset, true) !== 0x02014b50) throw new Error("bad central directory");
    const method = view.getUint16(offset + 10, true);
    const size = view.getUint32(offset + 20, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const local = view.getUint32(offset + 42, true);
    const entry = decoder.decode(data.subarray(offset + 46, offset + 46 + nameLen));
    if (entry === name) {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const compressed = data.subarray(start, start + size);
      const raw = method === 0 ? compressed : inflateRawSync(compressed);
      return decoder.decode(raw);
    }
    offset += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`missing ${name}`);
}

const sample = doc(
  h(1, "Title"),
  {
    type: "bulletList",
    content: [
      {
        type: "listItem",
        content: [
          p(text("Outer")),
          {
            type: "bulletList",
            content: [{ type: "listItem", content: [p(text("Inner"))] }],
          },
        ],
      },
    ],
  },
  {
    type: "table",
    content: [
      {
        type: "tableRow",
        content: [
          { type: "tableHeader", content: [p(text("H"))] },
          { type: "tableCell", content: [p(text("C"))] },
        ],
      },
    ],
  },
  { type: "image", attrs: { src: PNG, alt: "dot" } },
  { type: "paragraph", content: [{ type: "inlineMath", attrs: { latex: "E=mc^2" } }] },
  { type: "codeBlock", content: [text("const n = 1")] },
);

describe("Word export", () => {
  it("writes headings, nested lists, a table, an image, and math into document.xml", async () => {
    const { bytes, filename } = await exportDocxDocument(sample);
    expect(filename).toBe("title.docx");
    const xml = zipText(bytes, "word/document.xml");
    expect(xml).toContain("Heading1");
    expect(xml).toContain("Title");
    expect(xml).toContain("Outer");
    expect(xml).toContain("Inner");
    expect(xml).toContain("<w:numPr>");
    expect(xml).toContain('<w:ilvl w:val="1"/>');
    expect(xml).toContain("<w:tbl>");
    expect(xml).toContain("H");
    expect(xml).toContain("C");
    expect(xml).toMatch(/<w:drawing>|<a:blip /);
    expect(xml).toContain("E=mc^2");
    expect(xml).toContain("<m:oMath>");
    expect(xml).toContain("const n = 1");
  });

  it("uses a node's docx serializer from the registry", async () => {
    const { bytes } = await exportDocxDocument(doc({ type: "banner" }), {
      serializers: {
        banner: {
          html: () => "<p>banner</p>",
          docx: () => [new Paragraph({ children: [new TextRun("From the registry")] })],
        },
      },
    });
    expect(zipText(bytes, "word/document.xml")).toContain("From the registry");
  });
});

describe("Word import", () => {
  it("loads a generated docx and undo restores the previous document", async () => {
    const { bytes } = await exportDocxDocument(sample);
    const editor = createEditor("<p>before</p>");
    editors.push(editor);
    await importDocxFile(
      editor,
      new Blob([bytes.slice()], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
    );
    const json = JSON.stringify(editor.getJSON());
    expect(editor.getText()).toContain("Title");
    expect(editor.getText()).toContain("Outer");
    expect(editor.getText()).toContain("Inner");
    expect(json).toContain('"type":"heading"');
    expect(json).toContain('"type":"table"');
    expect(json).toContain('"type":"image"');
    editor.commands.undo();
    expect(editor.getText()).toContain("before");
    expect(editor.getText()).not.toContain("Title");
  });

  it("keeps a tag the schema does not know as an unsupported block", () => {
    const editor = createEditor("<p>before</p>");
    editors.push(editor);
    editor.commands.setContent(markUnknownHtml("<p>Hi</p><div class=\"shape\">Mystery</div>"), { contentType: "html" });
    expect(JSON.stringify(editor.getJSON())).toContain('"type":"unknownBlock"');
    expect(editor.getHTML()).toContain("data-unknown-block");
    expect(editor.getHTML()).toContain("Unsupported block");
    expect(editor.getText()).toContain("Hi");
  });
});

describe("PDF print", () => {
  it("adds print page breaks to the standalone HTML", () => {
    const html = serializeHtmlDocument(doc(p(text("hi"))), "T");
    expect(html).toContain("@media print");
    expect(html).toContain("break-inside:avoid");
    expect(html).toContain("break-after:avoid");
  });

  it("prints that HTML from a hidden frame", () => {
    vi.useFakeTimers();
    const print = vi.fn();
    const write = vi.fn();
    const frame = document.createElement("iframe");
    Object.defineProperty(frame, "contentDocument", {
      configurable: true,
      value: { open() {}, write, close() {} },
    });
    Object.defineProperty(frame, "contentWindow", {
      configurable: true,
      value: { print, focus() {}, addEventListener() {} },
    });
    const create = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation(((tag: string) =>
      tag === "iframe" ? frame : create(tag)) as typeof document.createElement);
    printHtmlDocument("<p>Hi</p>");
    expect(print).toHaveBeenCalledOnce();
    expect(write).toHaveBeenCalledWith("<p>Hi</p>");
    expect(frame.getAttribute("data-blockcn-print")).toBe("");
    expect(frame.style.position).toBe("fixed");
    vi.runOnlyPendingTimers();
  });
});

// Audit 2026-11-15 round 3 (FIX_PROGRESS "Round 9 audit", N4).
describe("Word export: ordered list numbering", () => {
  const ordered = (start: number | null, ...items: string[]) => ({
    type: "orderedList",
    attrs: start == null ? {} : { start },
    content: items.map((item) => ({ type: "listItem", content: [p(text(item))] })),
  });
  /** The numId of the paragraph that holds `label`. */
  const numIdOf = (xml: string, label: string) => {
    const paragraph = xml.split("<w:p>").find((chunk) => chunk.includes(`>${label}<`)) ?? "";
    return /<w:numId w:val="(\d+)"\/>/.exec(paragraph)?.[1];
  };

  it("N4 a second ordered list counts from 1 again, and `start` is kept", async () => {
    const content = doc(ordered(null, "A1", "A2"), p(text("between")), ordered(null, "B1"), ordered(5, "C5"));
    const { bytes } = await exportDocxDocument(content);
    const xml = zipText(bytes, "word/document.xml");
    const [a1, a2, b1, c5] = ["A1", "A2", "B1", "C5"].map((label) => numIdOf(xml, label));
    expect(a1).toBeDefined();
    expect(a1).toBe(a2);
    expect(b1).not.toBe(a1);
    expect(c5).not.toBe(b1);
    const numbering = zipText(bytes, "word/numbering.xml");
    expect(numbering).toMatch(new RegExp(`<w:num w:numId="${c5}"[^]*?<w:startOverride w:val="5"/>`));
  });
});

// Audit 2026-11-15 round 3 (FIX_PROGRESS "Round 9 audit", N5).
describe("Word export: picture size", () => {
  it("N5 a picture keeps its natural proportions when only a width is stored", async () => {
    const { bytes } = await exportDocxDocument(doc({ type: "image", attrs: { src: PNG, alt: "dot", width: 300 } }));
    const xml = zipText(bytes, "word/document.xml");
    const extent = /<wp:extent cx="(\d+)" cy="(\d+)"\/>/.exec(xml);
    expect(extent).not.toBeNull();
    // The PNG is 1×1, so the placed picture is square, not 300×200.
    expect(extent![1]).toBe(extent![2]);
  });
});
