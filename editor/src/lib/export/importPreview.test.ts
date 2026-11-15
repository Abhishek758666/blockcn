import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_EDITOR_CONTENT } from "@/editor-core/schema/demoContent";
import { MediaUpload } from "@/components/editor/mediaUpload";
import { createEditor, doc, fullSchemaExtensions, h, p, text } from "../../test/editor";
import { exportDocxDocument } from "./docx/exportDocx";
import { applyImport, clipboardImportSource, previewImport } from "./importPreview";

const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const editors: ReturnType<typeof createEditor>[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function editor() {
  const instance = createEditor(doc(p(text("Keep"))));
  editors.push(instance);
  return instance;
}

describe("import preview", () => {
  it("counts markdown blocks", async () => {
    const report = await previewImport(editor(), { kind: "markdown", text: "# Title\n\nBody" });
    expect(report.blocks).toBe(2);
    expect(report.unknown).toBe(0);
    expect(report.images).toBe(0);
    expect(report.doc.content?.map((node) => node.type)).toEqual(["heading", "paragraph"]);
  });

  it("counts HTML blocks, an unknown part, and a data-url image", async () => {
    const report = await previewImport(editor(), {
      kind: "html",
      text: `<h1>Hi</h1><div class="box">Odd</div><p><img src="${PNG}" alt="pic"></p>`,
    });
    expect(report.blocks).toBe(3);
    expect(report.unknown).toBe(1);
    expect(report.images).toBe(1);
  });

  it("counts a Word file", async () => {
    const source = editor();
    source.commands.setContent(doc(h(1, "Title"), { type: "image", attrs: { src: PNG, alt: "pic" } }));
    const exported = await exportDocxDocument(source.getJSON());
    const report = await previewImport(source, {
      kind: "docx",
      file: new Blob([exported.bytes.slice()]),
    });
    expect(report.blocks).toBeGreaterThanOrEqual(2);
    expect(report.images).toBe(1);
    expect(report.unknown).toBe(0);
  });

  it("replaces the document in one undo step", async () => {
    const instance = editor();
    const report = await previewImport(instance, { kind: "markdown", text: "# Title\n\nBody" });
    await applyImport(instance, report.doc, "replace");
    expect(instance.getText()).toContain("Title");
    expect(instance.getText()).not.toContain("Keep");
    instance.commands.undo();
    expect(instance.getText()).toContain("Keep");
    expect(instance.getText()).not.toContain("Title");
  });

  it("does not undo the edits made just before a replace", async () => {
    const instance = createEditor(DEFAULT_EDITOR_CONTENT);
    editors.push(instance);
    instance.commands.selectAll();
    instance.commands.deleteSelection();
    instance.commands.insertContent("Keep me");
    const report = await previewImport(instance, { kind: "markdown", text: "# Imported\n\nHello" });
    await applyImport(instance, report.doc, "replace");
    expect(instance.commands.undo()).toBe(true);
    expect(instance.getText()).toContain("Keep me");
    expect(instance.getText()).not.toContain("Node gallery");
  });

  it("inserts at the cursor in one undo step", async () => {
    const instance = editor();
    instance.commands.focus("end");
    const report = await previewImport(instance, { kind: "markdown", text: "# Title" });
    await applyImport(instance, report.doc, "insert");
    expect(instance.getText()).toContain("Keep");
    expect(instance.getText()).toContain("Title");
    instance.commands.undo();
    expect(instance.getText()).toContain("Keep");
    expect(instance.getText()).not.toContain("Title");
  });

  it("sends an imported image through the media uploader", async () => {
    const uploadFile = vi.fn(async () => ({ url: "https://cdn.example/pic.png" }));
    const instance = createEditor(doc(p(text("Keep"))), [
      ...fullSchemaExtensions.filter((extension) => extension.name !== "mediaUpload"),
      MediaUpload.configure({ uploadFile }),
    ]);
    editors.push(instance);
    const report = await previewImport(instance, {
      kind: "html",
      text: `<p><img src="${PNG}" alt="pic"></p>`,
    });
    expect(report.images).toBe(1);
    await applyImport(instance, report.doc, "replace");
    expect(uploadFile).toHaveBeenCalledTimes(1);
    const image = instance.getJSON().content?.find((node) => node.type === "image");
    expect(image?.attrs?.src).toBe("https://cdn.example/pic.png");
  });

  it("keeps the original image when the upload fails", async () => {
    const instance = createEditor(doc(p(text("Keep"))), [
      ...fullSchemaExtensions.filter((extension) => extension.name !== "mediaUpload"),
      MediaUpload.configure({
        uploadFile: async () => {
          throw new Error("offline");
        },
      }),
    ]);
    editors.push(instance);
    const report = await previewImport(instance, {
      kind: "html",
      text: `<p><img src="${PNG}" alt="pic"></p>`,
    });
    await applyImport(instance, report.doc, "replace");
    const image = instance.getJSON().content?.find((node) => node.type === "image");
    expect(image?.attrs?.src).toBe(PNG);
  });

  it("reads HTML from the clipboard, then plain text", async () => {
    const read = vi.fn(async () => [
      {
        types: ["text/html"],
        getType: async () => new Blob(["<h1>Pasted</h1>"], { type: "text/html" }),
      },
    ]);
    vi.stubGlobal("navigator", { clipboard: { read, readText: async () => "plain" } });
    expect(await clipboardImportSource()).toEqual({ kind: "html", text: "<h1>Pasted</h1>" });

    read.mockResolvedValueOnce([
      {
        types: ["text/plain"],
        getType: async () => new Blob(["# Plain"], { type: "text/plain" }),
      },
    ]);
    expect(await clipboardImportSource()).toEqual({ kind: "markdown", text: "# Plain" });

    read.mockRejectedValueOnce(new Error("denied"));
    expect(await clipboardImportSource()).toBeNull();
  });
});
