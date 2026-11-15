import { closeHistory } from "@tiptap/pm/history";
import { describe, expect, it } from "vitest";
import { editorExtensions } from "@/components/editor/reactExtensions";
import { createMediaExtensions } from "@/components/editor/mediaExtensions";
import { insertDataUrlImages, insertObjectUrlImages } from "@/components/editor/pasteImages";
import { exportRegistryOf } from "@/lib/export/registry";
import { serializeHtmlBody, serializeMarkdown } from "@/lib/export/serialize";
import { createEditor, doc, p, text } from "@/test/editor";

function mediaEditor(content: ReturnType<typeof doc>, options?: Parameters<typeof createMediaExtensions>[0]) {
  return createEditor(content, [...editorExtensions, ...createMediaExtensions(options)]);
}

function imageSrc(editor: ReturnType<typeof mediaEditor>): string | null {
  let src: string | null = null;
  editor.state.doc.descendants((node) => {
    if (node.type.name === "image" && typeof node.attrs.src === "string") src = node.attrs.src;
  });
  return src;
}

describe("media upgrades", () => {
  it("exports a caption as a figcaption and a markdown title", () => {
    const editor = mediaEditor(
      doc({ type: "image", attrs: { src: "https://x.test/a.png", alt: "Alt", caption: "A caption" } }),
    );
    const html = serializeHtmlBody(editor.getJSON(), undefined, editor.schema, exportRegistryOf(editor)?.serializers);
    expect(html).toContain("<figcaption");
    expect(html).toContain("A caption");
    expect(serializeMarkdown(editor.getJSON(), undefined, editor)).toContain('![Alt](https://x.test/a.png "A caption")');
    editor.destroy();
  });

  it("exports crop and rotation as CSS without changing the stored source", () => {
    const editor = mediaEditor(
      doc({
        type: "image",
        attrs: { src: "https://x.test/a.png", alt: "Alt", rotate: 90, cropX: 10, cropY: 10, cropWidth: 80, cropHeight: 80 },
      }),
    );
    const html = serializeHtmlBody(editor.getJSON(), undefined, editor.schema, exportRegistryOf(editor)?.serializers);
    expect(html).toContain("rotate(90deg)");
    expect(html).toContain("clip-path:inset(");
    expect(html).toContain("https://x.test/a.png");
    editor.destroy();
  });

  it("reorders a gallery in one undo step and drops blob URLs from export", () => {
    const editor = mediaEditor(
      doc({
        type: "gallery",
        attrs: {
          images: [
            { src: "https://a.test/1.png", alt: "One" },
            { src: "blob:https://local/2", alt: "Two" },
          ],
        },
      }),
    );
    let pos = -1;
    editor.state.doc.descendants((node, position) => {
      if (node.type.name === "gallery") pos = position;
    });
    editor.view.dispatch(closeHistory(editor.state.tr));
    expect(editor.commands.moveGalleryImage(pos, 0, 1)).toBe(true);
    const images = () => {
      const node = editor.state.doc.nodeAt(pos);
      const stored = node?.attrs.images;
      return Array.isArray(stored) ? stored.map((image: { src: string }) => image.src) : [];
    };
    expect(images()[0]).toBe("blob:https://local/2");
    editor.commands.undo();
    expect(images()[0]).toBe("https://a.test/1.png");

    const html = serializeHtmlBody(editor.getJSON(), undefined, editor.schema, exportRegistryOf(editor)?.serializers);
    expect(html).toContain("https://a.test/1.png");
    expect(html).not.toContain("blob:");
    const markdown = serializeMarkdown(editor.getJSON(), undefined, editor);
    expect(markdown).toContain("![One](https://a.test/1.png)");
    editor.destroy();
  });

  it("inserts an object URL, a data URL, and skips a data URL over the limit", async () => {
    const editor = mediaEditor(doc(p(text("x"))), { pasteImagesAs: "objectUrl" });
    insertObjectUrlImages(editor.view, [new File(["png"], "a.png", { type: "image/png" })]);
    expect(imageSrc(editor)?.startsWith("blob:")).toBe(true);
    editor.destroy();

    const data = mediaEditor(doc(p()));
    await insertDataUrlImages(data.view, [new File(["png"], "a.png", { type: "image/png" })]);
    expect(imageSrc(data)?.startsWith("data:image/")).toBe(true);
    data.destroy();

    const limited = mediaEditor(doc(p()));
    await insertDataUrlImages(limited.view, [new File([new Uint8Array(32)], "big.png", { type: "image/png" })], 8);
    expect(imageSrc(limited)).toBeNull();
    limited.destroy();
  });
});
